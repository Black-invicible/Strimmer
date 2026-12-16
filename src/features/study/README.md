# Study feature

Age-banded learning for children, teens and youth; lessons, materials, live classes, assessments, certificates and parental controls. Apply age-appropriate privacy and safety controls.

## Module boundary

Keep feature UI, domain logic, data access adapters and tests inside this feature. Reuse `src/shared` contracts for identity, session, uploads, payments, notifications and formatting. Never bypass Supabase Row Level Security or trust client-side role checks for privileged actions.

## Migration status

Target folder scaffolded. Existing legacy code remains active until this module has feature parity and passes its tests.
