'use client';

import { useState, useEffect } from 'react';

export type Provider = 'openai' | 'anthropic';

interface ModelInfo {
  model: string;
  configured: boolean;
}

interface SettingsModalProps {
  provider: Provider;
  onSave: (provider: Provider) => void;
  onClose: () => void;
}

export default function SettingsModal({ provider: initialProvider, onSave, onClose }: SettingsModalProps) {
  const [provider, setProvider] = useState<Provider>(initialProvider);
  const [models, setModels] = useState<{ openai: ModelInfo; anthropic: ModelInfo } | null>(null);

  useEffect(() => {
    fetch('/api/settings')
      .then((res) => res.json())
      .then(setModels)
      .catch(console.error);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(provider);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-gray-900 border border-gray-700 rounded-xl shadow-2xl w-full max-w-md mx-4 p-6">
        <h2 className="text-lg font-semibold text-gray-100 mb-4">Settings</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">
              Model provider
            </label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as Provider)}
              className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-gray-100 focus:outline-none focus:border-purple-500"
            >
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic</option>
            </select>
          </div>

          {models && (
            <div className="bg-gray-800 rounded-lg px-3 py-3 text-sm text-gray-400 space-y-1">
              <div className="flex justify-between">
                <span>Model:</span>
                <span className="text-gray-200">
                  {provider === 'openai' ? models.openai.model : models.anthropic.model}
                </span>
              </div>
              {!models[provider].configured && (
                <p className="text-yellow-400 text-xs mt-1">
                  API key not configured for this provider
                </p>
              )}
            </div>
          )}

          <div className="flex justify-end space-x-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-300 hover:text-gray-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="bg-purple-600 hover:bg-purple-700 text-white rounded-lg px-4 py-2 text-sm font-semibold transition-colors"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
