import {createClient} from '@supabase/supabase-js'
window.smetaClient=(url,key,storage)=>createClient(url,key,{auth:{storage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'smeta-auth'}})
