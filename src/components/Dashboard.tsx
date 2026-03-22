import React, { useState, useMemo, useCallback } from 'react';
import { Upload, Download, Calendar, Activity, Users, CheckCircle, AlertCircle } from 'lucide-react';
import { LogEntry, parseCSV, downloadCSV } from '../utils/dataProcessing';
import { Charts } from './Charts';
import { format, isAfter, isBefore, startOfDay, endOfDay } from 'date-fns';

export const Dashboard: React.FC = () => {
  const [rawLogs, setRawLogs] = useState<LogEntry[]>([]);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [error, setError] = useState<string>('');

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setError('');
      const parsedLogs = await parseCSV(file);
      setRawLogs(parsedLogs);
      
      if (parsedLogs.length > 0) {
        setStartDate(format(parsedLogs[0].timestamp, 'yyyy-MM-dd'));
        setEndDate(format(parsedLogs[parsedLogs.length - 1].timestamp, 'yyyy-MM-dd'));
      }
    } catch (err) {
      setError('CSVファイルの読み込みに失敗しました。フォーマットを確認してください。');
      console.error(err);
    }
  };

  const filteredLogs = useMemo(() => {
    if (!rawLogs.length) return [];
    let filtered = rawLogs;
    
    if (startDate) {
      const start = startOfDay(new Date(startDate));
      filtered = filtered.filter(log => !isBefore(log.timestamp, start));
    }
    if (endDate) {
      const end = endOfDay(new Date(endDate));
      filtered = filtered.filter(log => !isAfter(log.timestamp, end));
    }
    
    return filtered;
  }, [rawLogs, startDate, endDate]);

  const kpis = useMemo(() => {
    const total = filteredLogs.length;
    const resolved = filteredLogs.filter(l => l.isResolved).length;
    const unresolved = total - resolved;
    const hitRate = total > 0 ? ((resolved / total) * 100).toFixed(1) : '0.0';
    const missRate = total > 0 ? ((unresolved / total) * 100).toFixed(1) : '0.0';
    const uniqueUsers = new Set(filteredLogs.map(l => l.email)).size;
    
    return { total, hitRate, missRate, uniqueUsers, resolved, unresolved };
  }, [filteredLogs]);

  const handleDownloadResolved = useCallback(() => {
    const data = filteredLogs.filter(l => l.isResolved);
    downloadCSV(data, `resolved_logs_${format(new Date(), 'yyyyMMdd')}.csv`);
  }, [filteredLogs]);

  const handleDownloadUnresolved = useCallback(() => {
    const data = filteredLogs.filter(l => !l.isResolved);
    downloadCSV(data, `unresolved_logs_${format(new Date(), 'yyyyMMdd')}.csv`);
  }, [filteredLogs]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans pb-12">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-2">
          <Activity className="w-6 h-6 text-indigo-600" />
          <h1 className="text-xl font-bold text-slate-800">AI応答サービス ログ分析ダッシュボード</h1>
        </div>
        <div>
          <label className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-lg cursor-pointer transition-colors text-sm font-medium shadow-sm">
            <Upload className="w-4 h-4" />
            CSVアップロード
            <input type="file" accept=".csv" className="hidden" onChange={handleFileUpload} />
          </label>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 mt-8 space-y-8">
        {error && (
          <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-lg flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-500 mt-0.5" />
            <p className="text-red-700 text-sm">{error}</p>
          </div>
        )}

        {!rawLogs.length ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-sm">
            <div className="w-16 h-16 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <Upload className="w-8 h-8 text-indigo-500" />
            </div>
            <h2 className="text-lg font-semibold text-slate-700 mb-2">CSVファイルをアップロードしてください</h2>
            <p className="text-slate-500 text-sm max-w-md mx-auto">
              AI応答サービスのアクセスログ（日時、E-Mailアドレス、質問内容、回答、未解決）を含むCSVファイルを読み込むと、20種類のグラフと詳細な分析結果が表示されます。
            </p>
          </div>
        ) : (
          <>
            {/* Controls & KPIs */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Date Filter */}
              <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 lg:col-span-1 flex flex-col justify-center">
                <h3 className="text-sm font-semibold text-slate-500 mb-3 flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  対象期間
                </h3>
                <div className="space-y-3">
                  <div>
                    <input 
                      type="date" 
                      value={startDate} 
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                    />
                  </div>
                  <div className="text-center text-slate-400 text-xs">〜</div>
                  <div>
                    <input 
                      type="date" 
                      value={endDate} 
                      onChange={(e) => setEndDate(e.target.value)}
                      className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* KPI Cards */}
              <div className="lg:col-span-3 grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-center">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-blue-50 rounded-lg">
                      <Activity className="w-5 h-5 text-blue-600" />
                    </div>
                    <h3 className="text-sm font-medium text-slate-500">アクセス数</h3>
                  </div>
                  <div className="text-3xl font-bold text-slate-800">{kpis.total.toLocaleString()} <span className="text-base font-normal text-slate-500">件</span></div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-center">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-emerald-50 rounded-lg">
                      <CheckCircle className="w-5 h-5 text-emerald-600" />
                    </div>
                    <h3 className="text-sm font-medium text-slate-500">解決率</h3>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <div className="text-3xl font-bold text-slate-800">
                      {kpis.hitRate} <span className="text-xl text-slate-500 font-medium">%</span>
                    </div>
                    <span className="text-sm font-medium text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                      {kpis.resolved.toLocaleString()} / {kpis.total.toLocaleString()} 件
                    </span>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col justify-center">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="p-2 bg-purple-50 rounded-lg">
                      <Users className="w-5 h-5 text-purple-600" />
                    </div>
                    <h3 className="text-sm font-medium text-slate-500">ユニークユーザー</h3>
                  </div>
                  <div className="text-3xl font-bold text-slate-800">{kpis.uniqueUsers.toLocaleString()} <span className="text-base font-normal text-slate-500">人</span></div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="flex flex-wrap gap-4 items-center justify-between bg-white p-4 rounded-xl shadow-sm border border-slate-200">
              <div className="flex gap-3">
                <button 
                  onClick={handleDownloadResolved}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 rounded-lg text-sm font-medium transition-colors border border-emerald-200"
                >
                  <Download className="w-4 h-4" />
                  解決済リスト ({kpis.resolved}件)
                </button>
                <button 
                  onClick={handleDownloadUnresolved}
                  className="flex items-center gap-2 px-4 py-2 bg-orange-50 text-orange-700 hover:bg-orange-100 rounded-lg text-sm font-medium transition-colors border border-orange-200"
                >
                  <Download className="w-4 h-4" />
                  未解決リスト ({kpis.unresolved}件)
                </button>
              </div>
            </div>

            {/* Charts Grid */}
            <div>
              <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
                <Activity className="w-5 h-5 text-slate-500" />
                詳細分析レポート (20 Charts)
              </h2>
              <Charts logs={filteredLogs} />
            </div>
          </>
        )}
      </main>
    </div>
  );
};
