# Setup

## Backend

```bash
cd backend
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

## Frontend

```bash
cd frontend
npm install
npm run dev
```

O frontend de desenvolvimento roda em `http://localhost:3000` por padrao e usa proxy do Vite para `/api`.

## Stack completo

```bash
docker compose up -d --build
```

O stack Docker sobe o frontend em `http://localhost:3200`, o backend em `http://localhost:8090` e o MinIO local em `http://localhost:9010`.

## Referencias

- `README.md`
- `docs/development/docker-deployment.md`
- `docs/testing.md`
