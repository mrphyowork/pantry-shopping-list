import 'dotenv/config';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import { fileURLToPath } from 'url';
import { createClient } from '@supabase/supabase-js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Supabase for backend verification and data storage
const supabaseUrl = process.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = process.env.VITE_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    'Missing Supabase environment variables. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in your .env file.',
  );
}

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function startServer() {
  const app = express();
  app.use(express.json());

  // Middleware to verify Supabase token and attach user
  const authenticate = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: 'Unauthorized' });

    const token = authHeader.split(' ')[1];
    try {
      const { data: { user }, error } = await supabase.auth.getUser(token);
      if (error || !user) throw new Error('Invalid token');
      
      (req as any).user = user;
      (req as any).token = token; // Attach token for per-request client
      next();
    } catch (err) {
      res.status(401).json({ error: 'Invalid or expired token' });
    }
  };

  // Helper to get a Supabase client scoped to the current user
  const getSupabase = (req: any) => {
    return createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        headers: {
          Authorization: `Bearer ${req.token}`
        }
      }
    });
  };

  // API Routes
  app.get('/api/items', authenticate, async (req, res) => {
    try {
      const client = getSupabase(req);
      const { data, error } = await client
        .from('items')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const formattedItems = data.map((item: any) => ({
        ...item,
        isCompleted: !!item.is_completed
      }));
      res.json(formattedItems);
    } catch (err) {
      console.error('Supabase fetch error:', err);
      res.status(500).json({ error: 'Failed to fetch items' });
    }
  });

  app.post('/api/items', authenticate, async (req, res) => {
    const user = (req as any).user;
    const { name, note } = req.body;
    if (!name || typeof name !== 'string' || name.trim() === '') {
      return res.status(400).json({ error: 'Name is required' });
    }

    try {
      const client = getSupabase(req);
      const { data, error } = await client
        .from('items')
        .insert([
          { 
            name: name.trim(), 
            note: note ? note.trim() : null, 
            user_id: user.id 
          }
        ])
        .select()
        .single();
      
      if (error) throw error;
      res.status(201).json({ ...data, isCompleted: !!data.is_completed });
    } catch (err) {
      console.error('Supabase insert error:', err);
      res.status(500).json({ error: 'Failed to create item' });
    }
  });

  app.put('/api/items/:id', authenticate, async (req, res) => {
    const { id } = req.params;
    const { name, note, isCompleted } = req.body;

    try {
      const updates: any = {};
      if (name !== undefined) updates.name = name.trim();
      if (note !== undefined) updates.note = note ? note.trim() : null;
      if (isCompleted !== undefined) updates.is_completed = isCompleted;

      const client = getSupabase(req);
      const { data, error } = await client
        .from('items')
        .update(updates)
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      res.json({ ...data, isCompleted: !!data.is_completed });
    } catch (err) {
      console.error('Supabase update error:', err);
      res.status(500).json({ error: 'Failed to update item' });
    }
  });

  app.delete('/api/items/:id', authenticate, async (req, res) => {
    const { id } = req.params;
    try {
      const client = getSupabase(req);
      const { error } = await client
        .from('items')
        .delete()
        .eq('id', id);

      if (error) throw error;
      res.status(204).end();
    } catch (err) {
      console.error('Supabase delete error:', err);
      res.status(500).json({ error: 'Failed to delete item' });
    }
  });

  app.post('/api/items/clear-completed', authenticate, async (req, res) => {
    try {
      const client = getSupabase(req);
      const { error } = await client
        .from('items')
        .delete()
        .eq('is_completed', true);

      if (error) throw error;
      res.status(204).end();
    } catch (err) {
      console.error('Supabase clear error:', err);
      res.status(500).json({ error: 'Failed to clear items' });
    }
  });

  // Vite middleware setup
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
