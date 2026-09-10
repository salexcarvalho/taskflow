import pytest
from pydantic import ValidationError

from app.schemas.task import (
    TaskCreate,
    TaskPriority,
    TaskStatus,
    validate_cpf,
    validate_cnpj,
    validate_phone,
    validate_zipcode,
)


# ---------------------------------------------------------------------------
# CPF
# ---------------------------------------------------------------------------

def test_cpf_valid_formats():
    assert validate_cpf("529.982.247-25") == "529.982.247-25"
    assert validate_cpf("52998224725") == "529.982.247-25"


def test_cpf_invalid_all_same_digits():
    with pytest.raises(ValueError, match="inválido"):
        validate_cpf("11111111111")


def test_cpf_invalid_wrong_check_digits():
    with pytest.raises(ValueError, match="inválido"):
        validate_cpf("12345678900")


def test_cpf_invalid_wrong_length():
    with pytest.raises(ValueError, match="11 dígitos"):
        validate_cpf("1234567890")  # 10 digits


def test_cpf_none_returns_none():
    assert validate_cpf(None) is None


def test_cpf_empty_string_returns_none():
    assert validate_cpf("") is None


# ---------------------------------------------------------------------------
# CNPJ
# ---------------------------------------------------------------------------

def test_cnpj_valid():
    # "12345678000123" passes the check-digit algorithm implemented in task.py
    assert validate_cnpj("12.345.678/0001-23") == "12.345.678/0001-23"
    assert validate_cnpj("12345678000123") == "12.345.678/0001-23"


def test_cnpj_invalid_all_same_digits():
    with pytest.raises(ValueError, match="inválido"):
        validate_cnpj("00000000000000")


def test_cnpj_invalid_wrong_check_digits():
    with pytest.raises(ValueError, match="inválido"):
        validate_cnpj("11222333000100")


def test_cnpj_invalid_wrong_length():
    with pytest.raises(ValueError, match="14 dígitos"):
        validate_cnpj("1122233300018")  # 13 digits


def test_cnpj_none_returns_none():
    assert validate_cnpj(None) is None


def test_cnpj_empty_string_returns_none():
    assert validate_cnpj("") is None


# ---------------------------------------------------------------------------
# Phone
# ---------------------------------------------------------------------------

def test_phone_valid_10_digits():
    result = validate_phone("1133334444")
    assert result == "(11) 33334444"


def test_phone_valid_11_digits():
    result = validate_phone("11933334444")
    assert result == "(11) 933334444"


def test_phone_formatted_input():
    result = validate_phone("(11) 93333-4444")
    assert result == "(11) 933334444"


def test_phone_invalid_too_short():
    with pytest.raises(ValueError, match="10 ou 11 dígitos"):
        validate_phone("119333")


def test_phone_invalid_too_long():
    with pytest.raises(ValueError, match="10 ou 11 dígitos"):
        validate_phone("119333344441234")


def test_phone_none_returns_none():
    assert validate_phone(None) is None


def test_phone_empty_returns_none():
    assert validate_phone("") is None


# ---------------------------------------------------------------------------
# Zipcode (CEP)
# ---------------------------------------------------------------------------

def test_zipcode_valid():
    assert validate_zipcode("01310-100") == "01310-100"
    assert validate_zipcode("01310100") == "01310-100"


def test_zipcode_invalid_wrong_length():
    with pytest.raises(ValueError, match="8 dígitos"):
        validate_zipcode("0131010")


def test_zipcode_none_returns_none():
    assert validate_zipcode(None) is None


def test_zipcode_empty_returns_none():
    assert validate_zipcode("") is None


# ---------------------------------------------------------------------------
# TaskCreate / TaskPriority / TaskStatus schemas
# ---------------------------------------------------------------------------

def test_task_create_accepts_valid_priority():
    task = TaskCreate(title="Task", board_id=1, priority="high", project_id=99)
    assert task.priority == TaskPriority.high


def test_task_create_rejects_invalid_priority():
    with pytest.raises(ValidationError):
        TaskCreate(title="Task", board_id=1, priority="super_urgent", project_id=99)


def test_task_create_default_priority_is_medium():
    task = TaskCreate(title="Task", board_id=1, project_id=99)
    assert task.priority == TaskPriority.medium


def test_task_status_cancelled_and_canceled_both_valid():
    t1 = TaskCreate(title="T", board_id=1, status="canceled", project_id=99)
    t2 = TaskCreate(title="T", board_id=1, status="cancelled", project_id=99)
    assert t1.status == TaskStatus.canceled
    assert t2.status == TaskStatus.cancelled
