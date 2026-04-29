"""
Tests for board CRUD operations.
"""

import pytest
from fastapi import HTTPException

from app.models.board import Board, BoardColumn
from app.models.task import Task
from app.models.user import User
from app.models.workspace import MemberRole, MemberStatus, Workspace, WorkspaceMember
from app.services.auth_service import get_password_hash
from app.services.authorization_service import require_board_access


# ── Fixtures ─────────────────────────────────────────────────────────────────


def make_user(db, name, email, role="member"):
    user = User(
        name=name,
        email=email,
        password_hash=get_password_hash("Test1234!"),
        role=role,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def make_workspace(db, owner, slug_suffix=""):
    ws = Workspace(
        name=f"WS {owner.id}",
        slug=f"ws-boards-{owner.id}{slug_suffix}",
        owner_id=owner.id,
        is_active=1,
    )
    db.add(ws)
    db.commit()
    db.refresh(ws)

    db.add(
        WorkspaceMember(
            workspace_id=ws.id,
            user_id=owner.id,
            role=MemberRole.OWNER.value,
            status=MemberStatus.ACTIVE.value,
            invited_by=owner.id,
        )
    )
    db.commit()
    return ws


def make_board(db, ws, owner, name="Test Board"):
    board = Board(name=name, workspace_id=ws.id, owner_id=owner.id)
    db.add(board)
    db.commit()
    db.refresh(board)
    return board


def make_column(db, board, name="Col", position=0):
    col = BoardColumn(board_id=board.id, name=name, position=position)
    db.add(col)
    db.commit()
    db.refresh(col)
    return col


# ── Tests ─────────────────────────────────────────────────────────────────────


class TestBoardCreation:
    def test_create_board_persists_to_db(self, db_session):
        owner = make_user(db_session, "Owner BC", "owner-bc@test.com")
        ws = make_workspace(db_session, owner)

        board = make_board(db_session, ws, owner, "Sprint Board")

        fetched = db_session.query(Board).filter(Board.id == board.id).first()
        assert fetched is not None
        assert fetched.name == "Sprint Board"
        assert fetched.workspace_id == ws.id

    def test_board_belongs_to_workspace(self, db_session):
        owner = make_user(db_session, "Owner BW", "owner-bw@test.com")
        ws = make_workspace(db_session, owner)

        board = make_board(db_session, ws, owner)

        assert board.workspace_id == ws.id
        assert board.owner_id == owner.id


class TestColumnCRUD:
    def test_add_column_to_board(self, db_session):
        owner = make_user(db_session, "ColOwner", "col-owner@test.com")
        ws = make_workspace(db_session, owner)
        board = make_board(db_session, ws, owner)

        col = make_column(db_session, board, "To Do", position=0)

        assert col.id is not None
        assert col.board_id == board.id
        assert col.name == "To Do"

    def test_multiple_columns_ordered_by_position(self, db_session):
        owner = make_user(db_session, "MultiCol", "multicol@test.com")
        ws = make_workspace(db_session, owner)
        board = make_board(db_session, ws, owner)

        make_column(db_session, board, "Backlog", position=0)
        make_column(db_session, board, "In Progress", position=1)
        make_column(db_session, board, "Done", position=2)

        db_session.refresh(board)
        cols = (
            db_session.query(BoardColumn)
            .filter(BoardColumn.board_id == board.id)
            .order_by(BoardColumn.position)
            .all()
        )
        assert [c.name for c in cols] == ["Backlog", "In Progress", "Done"]

    def test_delete_column_removes_it(self, db_session):
        owner = make_user(db_session, "DelColOwner", "delcol@test.com")
        ws = make_workspace(db_session, owner)
        board = make_board(db_session, ws, owner)
        col = make_column(db_session, board, "Temp")

        col_id = col.id
        db_session.delete(col)
        db_session.commit()

        assert db_session.query(BoardColumn).filter(BoardColumn.id == col_id).first() is None


class TestBoardDeletion:
    def test_delete_board_cascades_columns(self, db_session):
        owner = make_user(db_session, "CascadeOwner", "cascade-del@test.com")
        ws = make_workspace(db_session, owner)
        board = make_board(db_session, ws, owner)
        col = make_column(db_session, board)

        board_id = board.id
        col_id = col.id

        db_session.delete(board)
        db_session.commit()

        assert db_session.query(Board).filter(Board.id == board_id).first() is None
        assert db_session.query(BoardColumn).filter(BoardColumn.id == col_id).first() is None

    def test_list_boards_only_returns_workspace_boards(self, db_session):
        owner1 = make_user(db_session, "Owner1 LB", "owner1-lb@test.com")
        owner2 = make_user(db_session, "Owner2 LB", "owner2-lb@test.com")
        ws1 = make_workspace(db_session, owner1, "-lb1")
        ws2 = make_workspace(db_session, owner2, "-lb2")

        make_board(db_session, ws1, owner1, "WS1 Board")
        make_board(db_session, ws2, owner2, "WS2 Board")

        ws1_boards = db_session.query(Board).filter(Board.workspace_id == ws1.id).all()
        ws2_boards = db_session.query(Board).filter(Board.workspace_id == ws2.id).all()

        assert len(ws1_boards) == 1
        assert ws1_boards[0].name == "WS1 Board"
        assert len(ws2_boards) == 1
        assert ws2_boards[0].name == "WS2 Board"


class TestBoardPermissions:
    def test_non_member_cannot_access_board(self, db_session):
        owner = make_user(db_session, "BoardOwner", "board-owner-perm@test.com")
        stranger = make_user(db_session, "Stranger", "stranger-perm@test.com")
        ws = make_workspace(db_session, owner)
        board = make_board(db_session, ws, owner)

        with pytest.raises(HTTPException) as exc_info:
            require_board_access(db_session, stranger, board.id, write=False)
        assert exc_info.value.status_code == 403

    def test_owner_can_read_board(self, db_session):
        owner = make_user(db_session, "ReadOwner", "read-owner-perm@test.com")
        ws = make_workspace(db_session, owner)
        board = make_board(db_session, ws, owner)

        result = require_board_access(db_session, owner, board.id, write=False)
        assert result.id == board.id

    def test_member_can_read_board(self, db_session):
        owner = make_user(db_session, "MemOwner", "mem-owner-perm@test.com")
        member_user = make_user(db_session, "Member", "member-perm@test.com")
        ws = make_workspace(db_session, owner)
        board = make_board(db_session, ws, owner)

        db_session.add(
            WorkspaceMember(
                workspace_id=ws.id,
                user_id=member_user.id,
                role=MemberRole.MEMBER.value,
                status=MemberStatus.ACTIVE.value,
                invited_by=owner.id,
            )
        )
        db_session.commit()

        result = require_board_access(db_session, member_user, board.id, write=False)
        assert result.id == board.id

    def test_member_cannot_write_board(self, db_session):
        owner = make_user(db_session, "WriteOwner2", "write-owner2-perm@test.com")
        member_user = make_user(db_session, "WriteMember", "writemember-perm@test.com")
        ws = make_workspace(db_session, owner)
        board = make_board(db_session, ws, owner)

        db_session.add(
            WorkspaceMember(
                workspace_id=ws.id,
                user_id=member_user.id,
                role=MemberRole.MEMBER.value,
                status=MemberStatus.ACTIVE.value,
                invited_by=owner.id,
            )
        )
        db_session.commit()

        with pytest.raises(HTTPException) as exc_info:
            require_board_access(db_session, member_user, board.id, write=True)
        assert exc_info.value.status_code == 403
