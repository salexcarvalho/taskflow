# Testing

## Backend

```bash
cd backend
source venv/bin/activate
rtk pytest --cov=app --cov-report=term --cov-report=xml
```

## Frontend

```bash
cd frontend
rtk npm run build
rtk npm run lint
rtk npm run test:coverage
rtk playwright test
```

## Regra

Comece sempre pela validacao mais estreita possivel. Se nao houver teste adequado, documente a lacuna em `results/` ou na resposta final.

## Gates atuais

- backend: `pytest` com threshold de cobertura em `65%`
- frontend: `vitest` com thresholds minimos em `frontend/vite.config.js`
- CI: lint backend/frontend, cobertura, build frontend e smoke Docker
