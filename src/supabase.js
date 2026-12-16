import { createClient } from '@supabase/supabase-js';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

// A chave "anon/publishable" é pública por natureza: quem protege os dados são as regras (RLS) do banco.
export const supabase = URL && KEY ? createClient(URL, KEY) : null;
