'use client';

import { useState } from 'react';

export interface DemoOptions {
  numConversations: number;
  provider: 'openai' | 'anthropic';
  maxLlmCalls?: number;
}

interface DemoModalProps {
  onRun: (options: DemoOptions) => void;
  onClose: () => void;
}

export default function DemoModal({ onRun, onClose }: DemoModalProps) {
  const [numConversations, setNumConversations] = useState('3');
  const [provider, setProvider] = useState<'openai' | 'anthropic'>('openai');
  const [maxLlmCalls, setMaxLlmCalls] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(numConversations) || 3;
    const options: DemoOptions = {
      numConversations: Math.max(1, parsed),
      provider,
    };
    const parsedMax = parseInt(maxLlmCalls);
    if (parsedMax > 0) {
      options.maxLlmCalls = parsedMax;
    }
    onRun(options);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="relative bg-gray-900 border border-gray-700 rounded-xl shadow-2xl w-full max-w-md mx-4 p-6">
        <h2 className="text-lg font-semibold text-gray-100 mb-4">Run Demo</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">
              Number of conversations
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={numConversations}
              onChange={(e) => setNumConversations(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="3"
              className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-gray-100 placeholder-gray-500 focus:outline-none focus:border-purple-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">
              Model provider
            </label>
            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value as 'openai' | 'anthropic')}
              className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-gray-100 focus:outline-none focus:border-purple-500"
            >
              <option value="openai">OpenAI</option>
              <option value="anthropic">Anthropic</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">
              Max LLM calls across all conversations
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={maxLlmCalls}
              onChange={(e) => setMaxLlmCalls(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="No limit"
              className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-gray-100 placeholder-gray-500 focus:outline-none focus:border-purple-500"
            />
          </div>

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
              Run
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
