from __future__ import annotations

from scripts.seed_test_data import parse_args, seed


if __name__ == "__main__":
    args = parse_args()
    seed(password=args.password, reset=args.reset)