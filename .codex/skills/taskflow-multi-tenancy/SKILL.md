# TaskFlow Multi-Tenancy

## Use quando

- tocar entidades tenantizadas, filtros por `workspace_id`, workspace ativo, dashboards ou consultas agregadas

## Checklist

1. Mapear onde o tenant e resolvido.
2. Procurar vazamento de dados entre workspaces.
3. Revisar backend, camada de API e frontend quando o fluxo atravessar fronteiras.
4. Validar com teste multi-tenant ou smoke protegido.