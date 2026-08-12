## Qué cambia
<!-- Resumen del cambio y por qué. Enlaza el issue: Closes #___ -->

## Checklist
- [ ] `npm run typecheck` pasa (TypeScript estricto)
- [ ] `npm test` pasa (smoke tests)
- [ ] Controllers delgados; la lógica vive en services
- [ ] Validación con Zod `.strict()` en `*.validation.ts` (si toca entrada)
- [ ] Respuestas con el contrato `{success,data}` / `{success,error:{code,message}}`
- [ ] Sin secretos ni `.env` en el diff
- [ ] Commits firmados con DCO (`git commit -s`) — ver [CONTRIBUTING.md](../CONTRIBUTING.md)

## Notas para quien revisa
