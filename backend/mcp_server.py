#!/usr/bin/env python
"""
TaskFlow MCP Server — stdio transport entrypoint.

Usage with Claude Desktop (add to claude_desktop_config.json):

    {
      "mcpServers": {
        "taskflow": {
          "command": "python",
          "args": ["/path/to/backend/mcp_server.py"],
          "env": {
            "DATABASE_URL": "postgresql+psycopg://taskflow:taskflow@localhost:5432/taskflow",
            "SECRET_KEY": "your-secret-key",
            "TASKFLOW_MCP_TOKEN": "your-jwt-token"
          }
        }
      }
    }

The server reads TASKFLOW_MCP_TOKEN from the environment to authenticate
all outgoing calls as that user.  Obtain a token via POST /api/v1/auth/login.
"""

import json
import os
import sys

# Ensure the backend package root is on the path when invoked directly.
sys.path.insert(0, os.path.dirname(__file__))

from app.config import settings  # noqa: E402 — path setup must come first
from app.database import SessionLocal  # noqa: E402
from app.mcp.server import CAPABILITIES, _TOOL_HANDLERS  # noqa: E402
from app.services.auth_service import get_current_user  # noqa: E402


def _handle_request(db, user, request: dict) -> dict:
    method = request.get("method", "")
    request_id = request.get("id")

    def _response(result=None, error=None):
        resp = {"jsonrpc": "2.0", "id": request_id}
        if error:
            resp["error"] = error
        else:
            resp["result"] = result
        return resp

    if method == "initialize":
        return _response(
            {
                "protocolVersion": "2024-11-05",
                "capabilities": {"tools": {}},
                "serverInfo": {
                    "name": CAPABILITIES["name"],
                    "version": CAPABILITIES["version"],
                },
            }
        )

    if method == "tools/list":
        return _response({"tools": CAPABILITIES["tools"]})

    if method == "tools/call":
        params = request.get("params", {})
        tool_name = params.get("name")
        arguments = params.get("arguments", {})

        handler = _TOOL_HANDLERS.get(tool_name)
        if handler is None:
            return _response(
                error={"code": -32601, "message": f"Tool not found: {tool_name}"}
            )

        try:
            result = handler(db, user, arguments)
            content_text = json.dumps(result, ensure_ascii=False, default=str)
            return _response(
                {
                    "content": [{"type": "text", "text": content_text}],
                    "isError": False,
                }
            )
        except Exception as exc:
            db.rollback()
            return _response(
                {
                    "content": [{"type": "text", "text": str(exc)}],
                    "isError": True,
                }
            )

    # Notifications (client → server, no response expected for notifications)
    if method.startswith("notifications/"):
        return None

    return _response(error={"code": -32601, "message": f"Method not found: {method}"})


def main():
    token = os.environ.get("TASKFLOW_MCP_TOKEN", "")
    if not token:
        print(
            json.dumps(
                {
                    "jsonrpc": "2.0",
                    "id": None,
                    "error": {
                        "code": -32000,
                        "message": "TASKFLOW_MCP_TOKEN environment variable not set",
                    },
                }
            ),
            flush=True,
        )
        sys.exit(1)

    db = SessionLocal()
    try:
        user = get_current_user(db, token)
        if not user:
            print(
                json.dumps(
                    {
                        "jsonrpc": "2.0",
                        "id": None,
                        "error": {"code": -32000, "message": "Invalid or expired token"},
                    }
                ),
                flush=True,
            )
            sys.exit(1)

        for line in sys.stdin:
            line = line.strip()
            if not line:
                continue
            try:
                request = json.loads(line)
            except json.JSONDecodeError as exc:
                response = {
                    "jsonrpc": "2.0",
                    "id": None,
                    "error": {"code": -32700, "message": f"Parse error: {exc}"},
                }
                print(json.dumps(response), flush=True)
                continue

            response = _handle_request(db, user, request)
            if response is not None:
                print(json.dumps(response, default=str), flush=True)
    finally:
        db.close()


if __name__ == "__main__":
    main()
