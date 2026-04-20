from __future__ import annotations

import argparse
import os
import sys
from datetime import timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.database import SessionLocal, init_db
from app.models.workspace import MemberStatus
from scripts._seed_utils import (
    DEFAULT_PASSWORD,
    ensure_audit_log,
    get_or_create_invitation,
    get_or_create_user,
    get_or_create_workspace,
    reset_seed_data,
    upsert_workspace_member,
    utcnow_naive,
)


SEED_USER_EMAILS = [
    "rbac-super@taskflow.io",
    "rbac-owner@taskflow.com",
    "rbac-admin@taskflow.com",
    "rbac-manager@taskflow.com",
    "rbac-member@taskflow.com",
    "rbac-guest@taskflow.com",
    "rbac-suspended@taskflow.com",
    "rbac-outsider@taskflow.com",
]

LEGACY_SEED_USER_EMAILS = [
    "rbac-super@taskflow.local",
    "rbac-owner@taskflow.local",
    "rbac-admin@taskflow.local",
    "rbac-manager@taskflow.local",
    "rbac-member@taskflow.local",
    "rbac-guest@taskflow.local",
    "rbac-suspended@taskflow.local",
    "rbac-outsider@taskflow.local",
]

SEED_WORKSPACE_SLUGS = [
    "rbac-lab",
    "rbac-outside",
]


def seed(password: str, reset: bool) -> None:
    init_db()
    db = SessionLocal()
    try:
        if reset:
            reset_result = reset_seed_data(
                db,
                workspace_slugs=SEED_WORKSPACE_SLUGS,
                user_emails=[*SEED_USER_EMAILS, *LEGACY_SEED_USER_EMAILS],
            )
            db.commit()
            print(f"[seed-rbac] reset executado: {reset_result}")

        super_admin = get_or_create_user(
            db,
            name="RBAC Super Admin",
            email="rbac-super@taskflow.io",
            role="super_admin",
            password=password,
        )
        owner = get_or_create_user(
            db,
            name="RBAC Owner",
            email="rbac-owner@taskflow.com",
            role="member",
            password=password,
        )
        admin = get_or_create_user(
            db,
            name="RBAC Admin",
            email="rbac-admin@taskflow.com",
            role="member",
            password=password,
        )
        manager = get_or_create_user(
            db,
            name="RBAC Manager",
            email="rbac-manager@taskflow.com",
            role="member",
            password=password,
        )
        member = get_or_create_user(
            db,
            name="RBAC Member",
            email="rbac-member@taskflow.com",
            role="member",
            password=password,
        )
        guest = get_or_create_user(
            db,
            name="RBAC Guest",
            email="rbac-guest@taskflow.com",
            role="member",
            password=password,
        )
        suspended = get_or_create_user(
            db,
            name="RBAC Suspended",
            email="rbac-suspended@taskflow.com",
            role="member",
            password=password,
        )
        outsider = get_or_create_user(
            db,
            name="RBAC Outsider",
            email="rbac-outsider@taskflow.com",
            role="member",
            password=password,
        )

        workspace = get_or_create_workspace(
            db,
            name="RBAC Lab",
            slug="rbac-lab",
            owner_id=owner.id,
            description="Workspace laboratorio para validar matriz de permissoes.",
        )
        outside_workspace = get_or_create_workspace(
            db,
            name="RBAC Outside",
            slug="rbac-outside",
            owner_id=outsider.id,
            description="Workspace externo para teste de isolamento de tenant.",
        )

        upsert_workspace_member(
            db,
            workspace_id=workspace.id,
            user_id=owner.id,
            role="owner",
            status=MemberStatus.ACTIVE.value,
            invited_by=owner.id,
        )
        upsert_workspace_member(
            db,
            workspace_id=workspace.id,
            user_id=admin.id,
            role="admin",
            status=MemberStatus.ACTIVE.value,
            invited_by=owner.id,
        )
        upsert_workspace_member(
            db,
            workspace_id=workspace.id,
            user_id=manager.id,
            role="manager",
            status=MemberStatus.ACTIVE.value,
            invited_by=owner.id,
        )
        upsert_workspace_member(
            db,
            workspace_id=workspace.id,
            user_id=member.id,
            role="member",
            status=MemberStatus.ACTIVE.value,
            invited_by=owner.id,
        )
        upsert_workspace_member(
            db,
            workspace_id=workspace.id,
            user_id=guest.id,
            role="guest",
            status=MemberStatus.ACTIVE.value,
            invited_by=owner.id,
        )
        upsert_workspace_member(
            db,
            workspace_id=workspace.id,
            user_id=suspended.id,
            role="member",
            status=MemberStatus.SUSPENDED.value,
            invited_by=owner.id,
        )

        upsert_workspace_member(
            db,
            workspace_id=outside_workspace.id,
            user_id=outsider.id,
            role="owner",
            status=MemberStatus.ACTIVE.value,
            invited_by=outsider.id,
        )

        get_or_create_invitation(
            db,
            workspace_id=workspace.id,
            email="rbac-pending-member@taskflow.com",
            role="member",
            invited_by=manager.id,
        )
        get_or_create_invitation(
            db,
            workspace_id=workspace.id,
            email="rbac-pending-admin@taskflow.com",
            role="admin",
            invited_by=owner.id,
        )

        ensure_audit_log(
            db,
            workspace_id=workspace.id,
            actor_user_id=owner.id,
            action="workspace.member.updated",
            resource_type="workspace_member",
            resource_id=admin.id,
            metadata_json={"change": "promote_to_admin"},
        )
        ensure_audit_log(
            db,
            workspace_id=workspace.id,
            actor_user_id=owner.id,
            action="workspace.ownership.transferred",
            resource_type="workspace",
            resource_id=workspace.id,
            metadata_json={
                "sample": True,
                "previous_owner_role": "admin",
                "timestamp": (utcnow_naive() - timedelta(days=2)).isoformat(),
            },
        )

        db.commit()

        print("[seed-rbac] cenario RBAC aplicado com sucesso")
        print("[seed-rbac] workspace principal: rbac-lab")
        print("[seed-rbac] workspace externo: rbac-outside")
        print("[seed-rbac] usuarios por papel:")
        print("  - super_admin: rbac-super@taskflow.io")
        print("  - owner: rbac-owner@taskflow.com")
        print("  - admin: rbac-admin@taskflow.com")
        print("  - manager: rbac-manager@taskflow.com")
        print("  - member: rbac-member@taskflow.com")
        print("  - guest: rbac-guest@taskflow.com")
        print("  - suspended: rbac-suspended@taskflow.com")
        print("  - outsider(owner de outro workspace): rbac-outsider@taskflow.com")
        print(f"[seed-rbac] senha padrao: {password}")
        print(f"[seed-rbac] DATABASE_URL atual: {os.getenv('DATABASE_URL', '(nao definido)')}")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Seed focado em cenarios de RBAC e isolamento multi-tenant.",
    )
    parser.add_argument(
        "--password",
        default=DEFAULT_PASSWORD,
        help="Senha padrao aplicada aos usuarios seed.",
    )
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Remove dados seed existentes antes de recriar.",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    seed(password=args.password, reset=args.reset)
