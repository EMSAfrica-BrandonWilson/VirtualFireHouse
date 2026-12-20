// These Edge Functions run on Deno; URL imports are resolved by Deno at runtime.
declare const Deno: any;

declare module 'https://deno.land/std@0.168.0/http/server.ts' {
  export function serve(handler: (request: Request) => Response | Promise<Response>): void;
}

declare module 'https://esm.sh/@supabase/supabase-js@2.38.4' {
  export { createClient } from '@supabase/supabase-js';
}

declare module 'https://esm.sh/@supabase/supabase-js@2.39.0' {
  export { createClient } from '@supabase/supabase-js';
}

declare module 'https://esm.sh/@supabase/supabase-js@2' {
  export { createClient } from '@supabase/supabase-js';
}

declare module 'https://deno.land/x/dotenv@v3.2.2/load.ts';