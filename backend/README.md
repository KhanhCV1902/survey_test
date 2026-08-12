# Backend — Surveys API

Python backend cho ứng dụng Surveys.

## Cấu trúc thư mục

```text
backend/
├── src/
│   └── surveys/
│       ├── __init__.py     # Package exports
│       ├── cli.py          # Interactive survey CLI logic
│       ├── main.py         # App entry point
│       └── models.py       # Dataclasses (Survey, Question, Response)
├── tests/
│   ├── __init__.py
│   └── test_models.py      # Unit tests
├── .gitignore
├── pyproject.toml          # Project config (build system & tools)
├── README.md
└── requirements.txt        # Dependencies
```

## Cài đặt

```bash
# Tạo và kích hoạt virtual environment
python -m venv .venv

# Windows
.venv\Scripts\activate
# macOS/Linux
source .venv/bin/activate

# Cài dependencies
pip install -r requirements.txt
```

## Chạy CLI

```bash
python -m src.surveys.main
```

## Chạy Tests

```bash
pytest
```

## Linting & Format

```bash
ruff check
ruff format
```
