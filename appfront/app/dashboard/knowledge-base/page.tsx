'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { knowledgeBaseService } from '@/lib/api/knowledge-base';
import type { KBDocument } from '@/lib/api/knowledge-base';
import {
  BookOpen,
  Upload,
  FileText,
  File,
  Trash2,
  Search,
  Loader2,
  CheckCircle,
  XCircle,
  Clock,
  Layers,
  X,
  Check,
} from 'lucide-react';

const STATUS_STYLES: Record<string, string> = {
  processing: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30',
  indexed: 'bg-green-500/10 text-green-400 border-green-500/30',
  error: 'bg-red-500/10 text-red-400 border-red-500/30',
};

const STATUS_ICONS: Record<string, React.ReactNode> = {
  processing: <Loader2 className="w-3 h-3 animate-spin" />,
  indexed: <CheckCircle className="w-3 h-3" />,
  error: <XCircle className="w-3 h-3" />,
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileIcon(mimeType: string) {
  if (mimeType?.includes('pdf')) return <FileText className="w-5 h-5 text-red-400" />;
  return <File className="w-5 h-5 text-blue-400" />;
}

export default function KnowledgeBasePage() {
  const [documents, setDocuments] = useState<KBDocument[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollTimerRef = useRef<NodeJS.Timeout | null>(null);

  const loadData = useCallback(async () => {
    try {
      const res = await knowledgeBaseService.listDocuments({ limit: 100 });
      setDocuments(res.documents || []);
      setTotal(res.total);
    } catch (err) {
      console.error('Failed to load documents:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Poll while any document is processing
  useEffect(() => {
    const hasProcessing = documents.some((d) => d.status === 'processing');
    if (hasProcessing) {
      pollTimerRef.current = setInterval(() => {
        loadData();
      }, 5000);
    }
    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, [documents, loadData]);

  const handleUpload = async (files: FileList | File[]) => {
    setUploadError('');
    setIsUploading(true);

    try {
      for (const file of Array.from(files)) {
        const ext = file.name.split('.').pop()?.toLowerCase();
        if (!['pdf', 'txt', 'md'].includes(ext || '')) {
          setUploadError(`Unsupported file type: .${ext}. Accepted: .pdf, .txt, .md`);
          continue;
        }
        if (file.size > 25 * 1024 * 1024) {
          setUploadError(`File too large: ${file.name}. Max 25MB.`);
          continue;
        }
        await knowledgeBaseService.uploadDocument(file);
      }
      await loadData();
    } catch (err: any) {
      console.error('Upload failed:', err);
      setUploadError(err?.response?.data?.details || err?.message || 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await knowledgeBaseService.deleteDocument(id);
      setDeletingId(null);
      loadData();
    } catch (err) {
      console.error('Failed to delete document:', err);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length > 0) {
      handleUpload(e.dataTransfer.files);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = () => {
    setDragOver(false);
  };

  const filteredDocuments = documents.filter((d) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        d.title.toLowerCase().includes(q) ||
        d.file_name.toLowerCase().includes(q)
      );
    }
    return true;
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0B1426] flex items-center justify-center">
        <Loader2 className="w-12 h-12 text-[#2DDAB1] animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B1426] p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 bg-gradient-to-br from-teal-600 to-cyan-600 rounded-xl flex items-center justify-center">
                <BookOpen className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-3xl font-bold text-[#F1F5F9]">Knowledge Base</h1>
            </div>
            <p className="text-[#64748B]">
              {total} document{total !== 1 ? 's' : ''} uploaded — agents use these to answer questions about your company
            </p>
          </div>
        </div>

        {/* Upload Zone */}
        <div
          className={`mb-6 border-2 border-dashed rounded-2xl p-8 text-center transition-all cursor-pointer ${
            dragOver
              ? 'border-teal-500 bg-teal-500/5'
              : 'border-[#1E3A5F] bg-[#111B2E] hover:border-teal-500/50'
          }`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                handleUpload(e.target.files);
                e.target.value = '';
              }
            }}
          />
          {isUploading ? (
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="w-10 h-10 text-teal-400 animate-spin" />
              <p className="text-[#94A3B8]">Uploading and processing...</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3">
              <div className="w-12 h-12 bg-teal-500/10 rounded-full flex items-center justify-center">
                <Upload className="w-6 h-6 text-teal-400" />
              </div>
              <div>
                <p className="text-[#F1F5F9] font-medium">
                  Drop files here or click to upload
                </p>
                <p className="text-[#64748B] text-sm mt-1">
                  Accepts PDF, TXT, MD — max 25MB per file
                </p>
              </div>
            </div>
          )}
        </div>

        {uploadError && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-red-400 text-sm flex items-center gap-2">
            <XCircle className="w-4 h-4 flex-shrink-0" />
            {uploadError}
            <button onClick={() => setUploadError('')} className="ml-auto">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Search */}
        {documents.length > 0 && (
          <div className="mb-6">
            <div className="relative max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748B]" />
              <input
                type="text"
                placeholder="Search documents..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-[#111B2E] border border-[#1E3A5F] rounded-xl text-[#F1F5F9] placeholder-[#64748B] focus:outline-none focus:border-teal-500/50"
              />
            </div>
          </div>
        )}

        {/* Documents List */}
        {filteredDocuments.length === 0 ? (
          <div className="bg-[#111B2E] border border-[#1E3A5F] rounded-2xl py-12 text-center">
            <BookOpen className="w-12 h-12 text-[#475569] mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-[#F1F5F9] mb-2">
              {documents.length === 0 ? 'No documents yet' : 'No matching documents'}
            </h3>
            <p className="text-[#64748B] mb-4">
              {documents.length === 0
                ? 'Upload company documents like contracts, policies, and handbooks to make your agents smarter'
                : 'Try adjusting your search'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredDocuments.map((doc) => (
              <div
                key={doc.id}
                className="bg-[#111B2E] border border-[#1E3A5F] rounded-xl p-5 hover:border-teal-500/30 transition-all"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    <div className="w-10 h-10 bg-[#0B1426] rounded-lg flex items-center justify-center flex-shrink-0">
                      {getFileIcon(doc.mime_type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-3 mb-1 flex-wrap">
                        <h3 className="text-base font-semibold text-[#F1F5F9] truncate">
                          {doc.title}
                        </h3>
                        <span
                          className={`px-2 py-0.5 text-xs font-medium rounded-full border inline-flex items-center gap-1 ${
                            STATUS_STYLES[doc.status] || STATUS_STYLES.error
                          }`}
                        >
                          {STATUS_ICONS[doc.status]}
                          {doc.status}
                        </span>
                      </div>

                      {doc.error_msg && (
                        <p className="text-red-400 text-xs mb-2">{doc.error_msg}</p>
                      )}

                      <div className="flex items-center gap-4 text-xs text-[#64748B] flex-wrap">
                        <span className="inline-flex items-center gap-1">
                          <File className="w-3 h-3" />
                          {doc.file_name}
                        </span>
                        <span>{formatFileSize(doc.file_size)}</span>
                        {doc.status === 'indexed' && (
                          <>
                            <span className="inline-flex items-center gap-1">
                              <Layers className="w-3 h-3" />
                              {doc.chunk_count} chunks
                            </span>
                            {doc.page_count > 0 && (
                              <span>{doc.page_count} page{doc.page_count !== 1 ? 's' : ''}</span>
                            )}
                          </>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {new Date(doc.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    {deletingId === doc.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDelete(doc.id)}
                          className="p-2 text-red-400 hover:text-red-300"
                          title="Confirm delete"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeletingId(null)}
                          className="p-2 text-[#64748B] hover:text-[#F1F5F9]"
                          title="Cancel"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setDeletingId(doc.id)}
                        className="p-2 text-[#64748B] hover:text-red-400 transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
