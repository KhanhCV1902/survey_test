# Surveys

Ứng dụng Surveys được tổ chức theo kiến trúc **monorepo** với backend Python và frontend React.

## Cấu trúc dự án

```text
Surveys/
├── backend/                    # Python backend (CLI + models)
│   ├── src/
│   │   └── surveys/
│   │       ├── __init__.py
│   │       ├── cli.py
│   │       ├── main.py
│   │       └── models.py
│   ├── tests/
│   │   ├── __init__.py
│   │   └── test_models.py
│   ├── .gitignore
│   ├── pyproject.toml
│   ├── README.md
│   └── requirements.txt
│
└── frontend/                   # React + Vite frontend
    ├── public/
    ├── src/
    │   ├── assets/
    │   ├── main.ts
    │   └── style.css
    ├── index.html
    ├── package.json
    ├── README.md
    └── tsconfig.json
```

## Bắt đầu nhanh

### Backend

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate      # Windows
pip install -r requirements.txt
python -m src.surveys.main
```

Xem thêm tại [backend/README.md](./backend/README.md).

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Xem thêm tại [frontend/README.md](./frontend/README.md).
