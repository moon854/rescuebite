# RescueBite — Food Waste Management & Surplus Food Rescue Marketplace

**Tagline:** *Save Food. Save Money. Save Our Planet.*

RescueBite is a full-stack food sustainability marketplace built for Pakistan (PKR currency, `+92` phone validation, Pakistan Standard Time pickup windows, and Pakistani cities/areas on Leaflet + OpenStreetMap).

## Tech Stack
- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Framer Motion, Lucide React, React Hook Form, Zod, Leaflet + OpenStreetMap (`react-leaflet`), Recharts, Sonner.
- **Backend:** Supabase (PostgreSQL with 22 tables, Row Level Security, Storage with 5 buckets, Auth, Realtime, Triggers, Atomic RPCs, and Deno Edge Functions).

## Strictly Real-Data Architecture
- Zero hardcoded businesses, food listings, orders, reviews, or invented statistics.
- Zero AI-generated or stock food images. Every image must be uploaded manually to Supabase Storage (`food-images`, `business-logos`, `business-covers`, `profile-images`, `business-documents`).
- Public pages display clean empty states until real businesses register, get approved by an admin, and upload real surplus listings.

## Setup Instructions

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Supabase Project
1. Create a Supabase project at https://supabase.com.
2. Run the SQL migrations in order inside the Supabase SQL Editor (or via Supabase CLI):
   - `supabase/migrations/202612130001_schema.sql` (22 tables, constraints, indexes)
   - `supabase/migrations/202612130002_rls_and_storage.sql` (RLS policies + 5 storage buckets)
   - `supabase/migrations/202612130003_functions_and_rpcs.sql` (Triggers, atomic checkout, pickup verification, expiry deactivation, Realtime)
   - `supabase/migrations/202612130004_seed_reference.sql` (10 food categories & platform settings defaults)

### 3. Deploy Edge Functions (Optional / Recommended for Payment Gateways)
```bash
supabase functions deploy verify-payment
supabase functions deploy expire-listings
supabase functions deploy process-refund
```
Set server-side secrets ONLY in Supabase Edge Function Secrets (never in `.env`):
- `JAZZCASH_INTEGRITY_SALT`
- `EASYPAISA_HASH_KEY`
- `ONLINE_GATEWAY_SECRET`

If gateway secrets are not configured, `Cash on Pickup` works immediately while online gateways record `pending_configuration` rather than simulating fake successful payments.

### 4. Configure Environment Variables
Copy `.env.example` to `.env`:
```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_APP_URL=http://localhost:5173
VITE_MAX_UPLOAD_MB=5
```

### 5. Provisioning an Admin Account Securely
Users cannot become admins via the signup form. After registering a user normally, promote them securely from the Supabase SQL Editor:
```sql
UPDATE public.profiles
SET role = 'admin'
WHERE email = 'admin@yourdomain.pk';
```

### 6. Run Locally & Run Tests
```bash
npm run dev
npm run test
npm run build
```
