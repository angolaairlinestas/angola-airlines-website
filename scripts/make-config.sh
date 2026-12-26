#!/bin/sh
# Writes js/config.js from .env
. ./.env
printf "window.CONFIG={SUPABASE_URL:'%s',SUPABASE_ANON_KEY:'%s'};\n" "$SUPABASE_URL" "$SUPABASE_ANON_KEY" > js/config.js
