// Gegevens van je Supabase-project (Project Settings → API).
// De publishable/anon key is bedoeld om publiek te zijn: de beveiliging zit in de regels (RLS)
// van supabase/schema.sql. Zet hier NOOIT de service_role- of secret-key.
export const SUPABASE_URL = 'https://zbbrazmzqqjnjuvnaswt.supabase.co'
export const SUPABASE_KEY = 'sb_publishable_0E_EzYt0XiIdMNy1fw5p9A_BesgF4uR'

// Publieke sleutel voor meldingen (Web Push). De geheime helft staat alleen in Supabase (secret VAPID_PRIVATE_KEY).
export const VAPID_PUBLIC_KEY = 'BDjDF_vnFDhdeBEcq5XNg-VfKlwff-t8ar0BtqXfpuBueQnmhYVg5PqRAO-r6nKVBEufYGYLYo2GTj47z9m_uas'
