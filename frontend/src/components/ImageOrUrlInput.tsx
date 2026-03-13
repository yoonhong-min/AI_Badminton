'use client';
import { useState } from 'react';

export default function ImageOrUrlInput({ file, onFileChange, url, onUrlChange }: {
  file: File | null;
  onFileChange: (f: File | null) => void;
  url: string;
  onUrlChange: (v: string) => void;
}) {
  const [mode, setMode] = useState<'image' | 'url'>('image');

  return (
    <div className="space-y-2">
      <div className="flex rounded-lg border border-gray-300 overflow-hidden text-sm">
        <button
          type="button"
          onClick={() => setMode('image')}
          className={`flex-1 py-2 text-center transition-colors ${
            mode === 'image'
              ? 'bg-blue-600 text-white font-medium'
              : 'bg-white text-gray-500 hover:bg-gray-50'
          }`}
        >
          파일 선택
        </button>
        <button
          type="button"
          onClick={() => setMode('url')}
          className={`flex-1 py-2 text-center border-l border-gray-300 transition-colors ${
            mode === 'url'
              ? 'bg-blue-600 text-white font-medium'
              : 'bg-white text-gray-500 hover:bg-gray-50'
          }`}
        >
          URL 입력
        </button>
      </div>

      {mode === 'image' && (
        <div>
          <label className="flex items-center gap-2 w-full border border-dashed border-gray-300 rounded-lg px-3 py-2.5 cursor-pointer hover:border-blue-400 hover:bg-blue-50 transition-colors">
            <span className="text-sm text-gray-400 flex-1 truncate">
              {file ? file.name : '이미지를 선택하세요'}
            </span>
            <span className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded shrink-0">찾아보기</span>
            <input type="file" accept="image/*" className="hidden"
              onChange={e => onFileChange(e.target.files?.[0] ?? null)} />
          </label>
          {file && (
            <div className="flex items-center gap-2 mt-2">
              <img src={URL.createObjectURL(file)} alt="preview"
                className="h-20 rounded border border-gray-200 object-contain bg-gray-50" />
              <button type="button" onClick={() => onFileChange(null)}
                className="text-xs text-red-400 hover:text-red-600 border border-red-200 rounded px-2 py-1">
                삭제
              </button>
            </div>
          )}
        </div>
      )}

      {mode === 'url' && (
        <input type="text" value={url} onChange={e => onUrlChange(e.target.value)}
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
          placeholder="https://..." />
      )}
    </div>
  );
}
