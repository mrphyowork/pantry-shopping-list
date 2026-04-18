import React, { useState, useEffect, useMemo } from 'react';
import { 
  Plus, 
  Trash2, 
  Circle, 
  Edit2, 
  X, 
  Search, 
  ShoppingBasket,
  Filter,
  Check,
  LogOut,
  User,
  Sun,
  Moon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { supabase } from './lib/supabase';
import { Auth } from './components/Auth';
import { Session } from '@supabase/supabase-js';

// Helper for Tailwind classes
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface GroceryItem {
  id: string;
  name: string;
  note: string | null;
  isCompleted: boolean;
  createdAt: string;
}

type FilterStatus = 'all' | 'pending' | 'completed';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [items, setItems] = useState<GroceryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  // Form state
  const [newItemName, setNewItemName] = useState('');
  const [newItemNote, setNewItemNote] = useState('');
  const [isAdding, setIsAdding] = useState(false);
  
  // Search and Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  
  // Edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editNote, setEditNote] = useState('');
  
  // Theme state
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('theme');
      if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    }
    return 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchItems = async () => {
    if (!session) return;
    try {
      setLoading(true);
      const response = await fetch('/api/items', {
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });
      if (!response.ok) throw new Error('Failed to fetch items');
      const data = await response.json();
      setItems(data);
      setError(null);
    } catch (err) {
      setError('Could not load your grocery list. Please try again.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (session) {
      fetchItems();
    }
  }, [session]);

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newItemName.trim() || !session) return;

    try {
      setIsAdding(true);
      const response = await fetch('/api/items', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ name: newItemName, note: newItemNote }),
      });
      if (!response.ok) throw new Error('Failed to add item');
      const newItem = await response.json();
      setItems([newItem, ...items]);
      setNewItemName('');
      setNewItemNote('');
      setError(null);
    } catch (err) {
      setError('Failed to add item. Please try again.');
    } finally {
      setIsAdding(false);
    }
  };

  const handleToggleComplete = async (item: GroceryItem) => {
    if (!session) return;
    try {
      const response = await fetch(`/api/items/${item.id}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ isCompleted: !item.isCompleted }),
      });
      if (!response.ok) throw new Error('Failed to update item');
      const updatedItem = await response.json();
      setItems(items.map(i => i.id === item.id ? updatedItem : i));
    } catch (err) {
      setError('Failed to update item status.');
    }
  };

  const handleDeleteItem = async (id: string) => {
    if (!session) return;
    try {
      const response = await fetch(`/api/items/${id}`, { 
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });
      if (!response.ok) throw new Error('Failed to delete item');
      setItems(items.filter(i => i.id !== id));
    } catch (err) {
      setError('Failed to delete item.');
    }
  };

  const handleClearCompleted = async () => {
    if (!session || !window.confirm('Are you sure you want to clear all completed items?')) return;
    try {
      const response = await fetch('/api/items/clear-completed', { 
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${session.access_token}`
        }
      });
      if (!response.ok) throw new Error('Failed to clear completed items');
      setItems(items.filter(i => !i.isCompleted));
    } catch (err) {
      setError('Failed to clear completed items.');
    }
  };

  const startEditing = (item: GroceryItem) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditNote(item.note || '');
  };

  const handleUpdateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId || !editName.trim() || !session) return;

    try {
      const response = await fetch(`/api/items/${editingId}`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session.access_token}`
        },
        body: JSON.stringify({ name: editName, note: editNote }),
      });
      if (!response.ok) throw new Error('Failed to update item');
      const updatedItem = await response.json();
      setItems(items.map(i => i.id === editingId ? updatedItem : i));
      setEditingId(null);
    } catch (err) {
      setError('Failed to update item.');
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  const filteredItems = useMemo(() => {
    return items
      .filter(item => {
        const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                             (item.note?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);
        const matchesFilter = filterStatus === 'all' || 
                             (filterStatus === 'pending' && !item.isCompleted) || 
                             (filterStatus === 'completed' && item.isCompleted);
        return matchesSearch && matchesFilter;
      });
  }, [items, searchQuery, filterStatus]);

  if (!session) {
    return <Auth onSuccess={fetchItems} />;
  }

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text-main)] font-sans selection:bg-[var(--accent)] selection:text-[var(--bg)] flex items-center justify-center p-4 sm:p-8 transition-colors duration-300">
      <div className="w-full max-w-[480px] h-[680px] bg-[var(--card)] border border-[var(--border)] rounded-[24px] shadow-[0_10px_30px_rgba(0,0,0,0.04)] flex flex-col overflow-hidden transition-all duration-300">
        {/* Header */}
        <header className="px-8 pt-8 pb-6 border-b border-[var(--border)] flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <ShoppingBasket size={18} className="text-[var(--accent)]" />
                <h1 className="text-2xl font-bold tracking-tight">Pantry</h1>
              </div>
              <div className="mt-1 text-[13px] font-medium text-[var(--text-muted)] flex items-center gap-2">
                <span>{items.filter(i => !i.isCompleted).length} items remaining</span>
                <span className="w-1 h-1 rounded-full bg-[var(--border)]" />
                <div className="flex items-center gap-1.5 group cursor-help transition-colors" title={session.user.email}>
                  <User size={12} className="text-[var(--text-placeholder)] transition-colors" />
                  <span className="max-w-[80px] truncate text-[11px] text-[var(--text-placeholder)]">{session.user.email?.split('@')[0]}</span>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              <button 
                onClick={toggleTheme}
                className="w-8 h-8 rounded-full bg-[var(--bg)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--accent)] hover:text-[var(--bg)] transition-all shadow-sm"
                title={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
              >
                {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
              </button>
              <button 
                onClick={handleClearCompleted}
                className="text-[12px] font-semibold text-[var(--error)] hover:opacity-80 transition-opacity"
              >
                Clear
              </button>
              <button 
                onClick={handleLogout}
                className="w-8 h-8 rounded-full bg-[var(--bg)] border border-[var(--border)] flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--accent)] hover:text-[var(--bg)] transition-all shadow-sm"
                title="Sign Out"
              >
                <LogOut size={14} />
              </button>
            </div>
          </div>
        </header>

        {/* Input Section */}
        <div className="px-8 py-6 bg-[var(--card)] flex-shrink-0">
          <form onSubmit={handleAddItem} className="flex flex-col gap-3">
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Add grocery item..."
                value={newItemName}
                onChange={(e) => setNewItemName(e.target.value)}
                className="w-full px-4 py-3.5 bg-[var(--input-bg)] border border-[var(--border)] rounded-xl text-[15px] outline-none focus:border-[var(--accent)] transition-colors placeholder:text-[var(--text-placeholder)] text-[var(--text-main)]"
                autoFocus
              />
              <input
                type="text"
                placeholder="Add a note (brand, size, store)..."
                value={newItemNote}
                onChange={(e) => setNewItemNote(e.target.value)}
                className="w-full px-1 text-[12px] text-[var(--text-muted)] outline-none placeholder:text-[var(--text-placeholder)] bg-transparent"
              />
            </div>
            <button
              type="submit"
              disabled={!newItemName.trim() || isAdding}
              className={cn(
                "w-full py-3 bg-[var(--accent)] text-[var(--bg)] rounded-[10px] text-sm font-semibold transition-all",
                "hover:opacity-90 active:scale-[0.98] disabled:opacity-30 disabled:hover:scale-100",
                "flex items-center justify-center gap-2"
              )}
            >
              {isAdding ? (
                <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Plus size={16} />
                  Add to List
                </>
              )}
            </button>
          </form>
        </div>

        {/* Error Alert */}
        <AnimatePresence>
          {error && (
            <motion.div 
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="px-8 overflow-hidden"
            >
              <div className="mb-4 p-3 bg-red-50 border border-red-100 text-red-600 rounded-xl flex items-center justify-between">
                <span className="text-xs font-medium">{error}</span>
                <button onClick={() => setError(null)} className="p-1 hover:bg-red-100 rounded-lg transition-colors">
                  <X size={14} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* List Container */}
        <div className="flex-1 overflow-y-auto px-4 custom-scrollbar bg-[var(--card)]">
          {loading && items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center gap-3 text-[var(--text-muted)]">
              <div className="w-8 h-8 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
              <p className="text-[13px] font-medium">Loading inventory...</p>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-[var(--text-muted)] px-8 text-center bg-[var(--card)]">
              <div className="w-12 h-12 bg-[var(--bg)] rounded-[18px] flex items-center justify-center mb-3">
                <Search size={22} className="opacity-30 text-[var(--text-placeholder)]" />
              </div>
              <p className="text-sm font-semibold text-[var(--text-main)]">No items found</p>
              <p className="text-[12px] mt-1">Try adjusting your filters or adding an item.</p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)]">
              <AnimatePresence mode="popLayout">
                {filteredItems.map((item) => (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className={cn(
                      "group flex items-start p-4 gap-4",
                      item.isCompleted && "completed"
                    )}
                  >
                    {editingId === item.id ? (
                      <form onSubmit={handleUpdateItem} className="flex-1 flex flex-col gap-2">
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className="w-full text-[15px] font-medium px-3 py-2 bg-[var(--bg)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--accent)] text-[var(--text-main)]"
                          autoFocus
                        />
                        <input
                          type="text"
                          value={editNote}
                          onChange={(e) => setEditNote(e.target.value)}
                          className="w-full text-[12px] px-3 py-1 bg-[var(--bg)] border border-[var(--border)] rounded-lg outline-none focus:border-[var(--accent)] text-[var(--text-main)]"
                          placeholder="Note..."
                        />
                        <div className="flex gap-2 justify-end mt-1">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="text-[11px] font-bold tracking-wider uppercase text-[var(--text-muted)] px-2 py-1"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="text-[11px] font-bold tracking-wider uppercase text-[var(--accent)] px-2 py-1"
                          >
                            Save
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <button
                          onClick={() => handleToggleComplete(item)}
                          className={cn(
                            "mt-0.5 flex-shrink-0 w-[22px] h-[22px] border-2 border-[var(--border)] rounded-[6px] flex items-center justify-center transition-all",
                            item.isCompleted 
                              ? "bg-[var(--accent)] border-[var(--accent)] text-[var(--bg)]" 
                              : "hover:border-[var(--accent)]"
                          )}
                        >
                          {item.isCompleted && <Check size={14} strokeWidth={3} />}
                        </button>

                        <div className="flex-1 min-w-0">
                          <p className={cn(
                            "text-[15px] font-medium transition-all break-words leading-tight",
                            item.isCompleted ? "text-[var(--text-placeholder)] line-through" : "text-[var(--text-main)]"
                          )}>
                            {item.name}
                          </p>
                          {item.note && (
                            <p className={cn(
                              "text-[12px] mt-0.5 break-words leading-[1.4]",
                              item.isCompleted ? "text-[var(--text-placeholder)] opacity-70" : "text-[var(--text-muted)]"
                            )}>
                              {item.note}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-3 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0">
                          <button
                            onClick={() => startEditing(item)}
                            className="text-[11px] font-bold tracking-wider uppercase text-[var(--accent)] hover:underline underline-offset-4"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteItem(item.id)}
                            className="text-[11px] font-bold tracking-wider uppercase text-[var(--error)] hover:underline underline-offset-4"
                          >
                            Delete
                          </button>
                        </div>
                      </>
                    )}
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="px-8 py-5 border-t border-[var(--border)] flex items-center justify-between flex-shrink-0 bg-[var(--card)]">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(['all', 'pending', 'completed'] as FilterStatus[]).map((status) => (
              <button
                key={status}
                onClick={() => setFilterStatus(status)}
                className={cn(
                  "px-3 py-1 bg-[var(--bg)] rounded-[100px] text-[12px] font-medium transition-all whitespace-nowrap",
                  filterStatus === status 
                    ? "text-[var(--text-main)] ring-1 ring-[var(--accent)]" 
                    : "text-[var(--text-muted)] hover:text-[var(--text-main)]"
                )}
              >
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </button>
            ))}
          </div>

          <div className="relative group ml-4">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-placeholder)] group-focus-within:text-[var(--text-main)]" />
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-32 sm:w-40 pl-8 pr-3 py-1.5 bg-[var(--bg)] rounded-xl text-[12px] outline-none focus:ring-1 focus:ring-[var(--border)] transition-all text-[var(--text-main)] placeholder:text-[var(--text-placeholder)]"
            />
          </div>
        </footer>
      </div>
    </div>
  );
}
