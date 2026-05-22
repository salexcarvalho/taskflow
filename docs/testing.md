# Testing

## Backend

```bash
cd backend
rtk pytest
```

## Frontend

```bash
cd frontend
rtk npm run build
rtk vitest run
rtk playwright test
```

## Regra

Comece sempre pela validacao mais estreita possivel. Se nao houver teste adequado, documente a lacuna em `results/` ou na resposta final.
