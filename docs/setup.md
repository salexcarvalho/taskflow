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

## Stack completo

```bash
docker compose up -d --build
```

## Referencias

- `README.md`
- `DOCKER_DEPLOYMENT.md`
- `CLAUDE.md`
