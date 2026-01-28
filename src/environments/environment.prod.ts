// Production environment configuration

export const environment = {
    production: true,
    supabase: {
        url: 'YOUR_SUPABASE_URL',
        anonKey: 'YOUR_SUPABASE_ANON_KEY'
    },
    gemini: {
        apiKey: 'YOUR_GEMINI_API_KEY'
    }
};
