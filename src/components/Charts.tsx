import React, { useMemo } from 'react';
import {
  LineChart, Line, BarChart, Bar, AreaChart, Area, PieChart, Pie, Cell,
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ScatterChart, Scatter, ZAxis,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { LogEntry, extractKeywords } from '../utils/dataProcessing';
import { format, parseISO } from 'date-fns';

interface ChartsProps {
  logs: LogEntry[];
}

const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8', '#82ca9d', '#ffc658', '#8dd1e1', '#a4de6c', '#d0ed57'];
const RESOLVED_COLOR = '#00C49F';
const UNRESOLVED_COLOR = '#FF8042';

export const Charts: React.FC<ChartsProps> = ({ logs }) => {
  const data = useMemo(() => {
    if (!logs.length) return null;

    // 1. Daily Access & 7. Daily Resolution
    const dailyMap: Record<string, { date: string, total: number, resolved: number, unresolved: number }> = {};
    // 2. Time of Day & 9. Time of Day Miss Rate
    const hourMap: Record<number, { hour: number, total: number, resolved: number, unresolved: number }> = {};
    // 3. Day of Week & 8. Day of Week Resolution
    const dowMap: Record<number, { dow: number, label: string, total: number, resolved: number, unresolved: number }> = {};
    const dowLabels = ['日', '月', '火', '水', '木', '金', '土'];
    
    // 10. Domain Share & 12. Domain Miss Rate
    const domainMap: Record<string, { domain: string, total: number, resolved: number, unresolved: number }> = {};
    // 11. Top 10 Users
    const userMap: Record<string, number> = {};
    // 13. Repeat User Distribution
    const userCountMap: Record<string, number> = {};
    
    // 15. Top Keywords & 16. Missed Keywords
    const keywordMap: Record<string, number> = {};
    const missedKeywordMap: Record<string, number> = {};
    
    // 17. Category Share & 18. Category Miss Rate
    const categoryMap: Record<string, { category: string, total: number, resolved: number, unresolved: number }> = {};
    
    // 19. Question Length Distribution
    const qLengthMap: Record<string, number> = {};
    
    // 20. Q&A Length Correlation
    const qaScatterData: any[] = [];
    
    // 14. Domain vs Time Heatmap (Scatter)
    const heatmapData: any[] = [];

    // Initialize maps
    for (let i = 0; i < 24; i++) hourMap[i] = { hour: i, total: 0, resolved: 0, unresolved: 0 };
    for (let i = 0; i < 7; i++) dowMap[i] = { dow: i, label: dowLabels[i], total: 0, resolved: 0, unresolved: 0 };

    logs.forEach(log => {
      // Daily
      if (!dailyMap[log.dateStr]) dailyMap[log.dateStr] = { date: log.dateStr, total: 0, resolved: 0, unresolved: 0 };
      dailyMap[log.dateStr].total++;
      if (log.isResolved) dailyMap[log.dateStr].resolved++;
      else dailyMap[log.dateStr].unresolved++;

      // Hour
      hourMap[log.hour].total++;
      if (log.isResolved) hourMap[log.hour].resolved++;
      else hourMap[log.hour].unresolved++;

      // DOW
      dowMap[log.dayOfWeek].total++;
      if (log.isResolved) dowMap[log.dayOfWeek].resolved++;
      else dowMap[log.dayOfWeek].unresolved++;

      // Domain
      if (!domainMap[log.domain]) domainMap[log.domain] = { domain: log.domain, total: 0, resolved: 0, unresolved: 0 };
      domainMap[log.domain].total++;
      if (log.isResolved) domainMap[log.domain].resolved++;
      else domainMap[log.domain].unresolved++;

      // User
      userMap[log.email] = (userMap[log.email] || 0) + 1;
      userCountMap[log.email] = (userCountMap[log.email] || 0) + 1;

      // Keywords
      const kws = extractKeywords(log.question);
      kws.forEach(kw => {
        keywordMap[kw] = (keywordMap[kw] || 0) + 1;
        if (!log.isResolved) missedKeywordMap[kw] = (missedKeywordMap[kw] || 0) + 1;
      });

      // Category
      if (!categoryMap[log.category]) categoryMap[log.category] = { category: log.category, total: 0, resolved: 0, unresolved: 0 };
      categoryMap[log.category].total++;
      if (log.isResolved) categoryMap[log.category].resolved++;
      else categoryMap[log.category].unresolved++;

      // Q Length
      const lenBin = Math.floor(log.qLength / 10) * 10;
      const binLabel = `${lenBin}-${lenBin + 9}文字`;
      qLengthMap[binLabel] = (qLengthMap[binLabel] || 0) + 1;

      // Scatter
      if (log.isResolved) {
        qaScatterData.push({ q: log.qLength, a: log.aLength });
      }

      // Heatmap
      heatmapData.push({ hour: log.hour, domain: log.domain, value: 1 });
    });

    // 4. Cumulative Access
    let cumSum = 0;
    const dailyData = Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date)).map(d => {
      cumSum += d.total;
      return { ...d, cumulative: cumSum };
    });

    // 5. Keyword Trend (Top 3)
    const top3Kws = Object.entries(keywordMap).sort((a, b) => b[1] - a[1]).slice(0, 3).map(k => k[0]);
    const kwTrendMap: Record<string, any> = {};
    logs.forEach(log => {
      if (!kwTrendMap[log.dateStr]) kwTrendMap[log.dateStr] = { date: log.dateStr };
      const kws = extractKeywords(log.question);
      top3Kws.forEach(kw => {
        if (!kwTrendMap[log.dateStr][kw]) kwTrendMap[log.dateStr][kw] = 0;
        if (kws.includes(kw)) kwTrendMap[log.dateStr][kw]++;
      });
    });
    const kwTrendData = Object.values(kwTrendMap).sort((a, b) => a.date.localeCompare(b.date));

    // 6. Resolution Rate
    const totalResolved = logs.filter(l => l.isResolved).length;
    const resolutionData = [
      { name: '解決済', value: totalResolved },
      { name: '未回答', value: logs.length - totalResolved }
    ];

    // 9. Time of Day Miss Rate
    const hourData = Object.values(hourMap).map(h => ({
      ...h,
      missRate: h.total > 0 ? Math.round((h.unresolved / h.total) * 100) : 0
    }));

    // 11. Top Users
    const topUsersData = Object.entries(userMap)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([email, count]) => ({ email, count }));

    // 13. Repeat User Distribution
    const repeatMap: Record<string, number> = { '1回': 0, '2回': 0, '3回': 0, '4回以上': 0 };
    Object.values(userCountMap).forEach(count => {
      if (count === 1) repeatMap['1回']++;
      else if (count === 2) repeatMap['2回']++;
      else if (count === 3) repeatMap['3回']++;
      else repeatMap['4回以上']++;
    });
    const repeatData = Object.entries(repeatMap).map(([label, count]) => ({ label, count }));

    // 15 & 16. Keywords
    const topKwsData = Object.entries(keywordMap).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([kw, count]) => ({ kw, count }));
    const missedKwsData = Object.entries(missedKeywordMap).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([kw, count]) => ({ kw, count }));

    // 18. Category Miss Rate
    const categoryData = Object.values(categoryMap).map(c => ({
      ...c,
      missRate: c.total > 0 ? Math.round((c.unresolved / c.total) * 100) : 0
    }));

    // 19. Q Length Data
    const qLengthData = Object.entries(qLengthMap).sort((a, b) => parseInt(a[0]) - parseInt(b[0])).map(([label, count]) => ({ label, count }));

    // Domain Heatmap aggregation
    const heatmapAgg: Record<string, number> = {};
    heatmapData.forEach(d => {
      const key = `${d.hour}-${d.domain}`;
      heatmapAgg[key] = (heatmapAgg[key] || 0) + 1;
    });
    const heatmapFinal = Object.entries(heatmapAgg).map(([key, val]) => {
      const [hour, domain] = key.split('-');
      return { hour: parseInt(hour), domain, count: val };
    });

    return {
      dailyData, hourData, dowData: Object.values(dowMap), domainData: Object.values(domainMap),
      kwTrendData, top3Kws, resolutionData, topUsersData, repeatData, topKwsData, missedKwsData,
      categoryData, qLengthData, qaScatterData, heatmapFinal
    };
  }, [logs]);

  if (!data) return null;

  const ChartCard = ({ title, children }: { title: string, children: React.ReactNode }) => (
    <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex flex-col h-80">
      <h3 className="text-sm font-semibold text-slate-700 mb-4">{title}</h3>
      <div className="flex-1 w-full h-full min-h-0">
        {children}
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
      {/* 1. Daily Access */}
      <ChartCard title="1. 日別問い合わせ件数推移">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data.dailyData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" tickFormatter={(v) => format(parseISO(v), 'M/d')} fontSize={12} />
            <YAxis fontSize={12} />
            <Tooltip labelFormatter={(v) => format(parseISO(v as string), 'yyyy/MM/dd')} />
            <Line type="monotone" dataKey="total" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} name="件数" />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 2. Time of Day */}
      <ChartCard title="2. 時間帯別問い合わせ傾向">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.hourData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="hour" tickFormatter={(v) => `${v}時`} fontSize={12} />
            <YAxis fontSize={12} />
            <Tooltip formatter={(val) => [`${val}件`, '件数']} labelFormatter={(v) => `${v}時台`} />
            <Bar dataKey="total" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 3. Day of Week */}
      <ChartCard title="3. 曜日別問い合わせ件数">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.dowData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" fontSize={12} />
            <YAxis fontSize={12} />
            <Tooltip formatter={(val) => [`${val}件`, '件数']} />
            <Bar dataKey="total" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 4. Cumulative Access */}
      <ChartCard title="4. 累積問い合わせ件数推移">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data.dailyData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" tickFormatter={(v) => format(parseISO(v), 'M/d')} fontSize={12} />
            <YAxis fontSize={12} />
            <Tooltip labelFormatter={(v) => format(parseISO(v as string), 'yyyy/MM/dd')} />
            <Area type="monotone" dataKey="cumulative" stroke="#f59e0b" fill="#fcd34d" name="累積件数" />
          </AreaChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 5. Keyword Trend */}
      <ChartCard title="5. 特定キーワードのトレンド推移">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data.kwTrendData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" tickFormatter={(v) => format(parseISO(v), 'M/d')} fontSize={12} />
            <YAxis fontSize={12} />
            <Tooltip labelFormatter={(v) => format(parseISO(v as string), 'yyyy/MM/dd')} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            {data.top3Kws.map((kw, i) => (
              <Line key={kw} type="monotone" dataKey={kw} stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={false} />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 6. Resolution Rate */}
      <ChartCard title="6. 回答有無の全体割合">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data.resolutionData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value" label={({name, percent}) => `${name} ${(percent * 100).toFixed(0)}%`}>
              <Cell fill={RESOLVED_COLOR} />
              <Cell fill={UNRESOLVED_COLOR} />
            </Pie>
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 7. Daily Resolution */}
      <ChartCard title="7. 日別・回答有無の推移">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.dailyData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="date" tickFormatter={(v) => format(parseISO(v), 'M/d')} fontSize={12} />
            <YAxis fontSize={12} />
            <Tooltip labelFormatter={(v) => format(parseISO(v as string), 'yyyy/MM/dd')} />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar dataKey="resolved" stackId="a" fill={RESOLVED_COLOR} name="解決済" />
            <Bar dataKey="unresolved" stackId="a" fill={UNRESOLVED_COLOR} name="未回答" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 8. Day of Week Resolution */}
      <ChartCard title="8. 曜日別・回答有無の割合">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.dowData} layout="vertical">
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" fontSize={12} />
            <YAxis dataKey="label" type="category" fontSize={12} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar dataKey="resolved" stackId="a" fill={RESOLVED_COLOR} name="解決済" />
            <Bar dataKey="unresolved" stackId="a" fill={UNRESOLVED_COLOR} name="未回答" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 9. Time of Day Miss Rate */}
      <ChartCard title="9. 時間帯別・未回答率">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data.hourData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="hour" tickFormatter={(v) => `${v}時`} fontSize={12} />
            <YAxis tickFormatter={(v) => `${v}%`} fontSize={12} />
            <Tooltip formatter={(val) => [`${val}%`, '未回答率']} labelFormatter={(v) => `${v}時台`} />
            <Line type="monotone" dataKey="missRate" stroke={UNRESOLVED_COLOR} strokeWidth={2} dot={{ r: 3 }} name="未回答率" />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 10. Domain Share */}
      <ChartCard title="10. ドメイン別問い合わせ割合">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data.domainData} cx="50%" cy="50%" outerRadius={80} dataKey="total" nameKey="domain" label={({domain, percent}) => percent > 0.05 ? domain : ''}>
              {data.domainData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 11. Top 10 Users */}
      <ChartCard title="11. ユーザー別問い合わせ件数Top10">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.topUsersData} layout="vertical" margin={{ left: 40 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" fontSize={12} />
            <YAxis dataKey="email" type="category" fontSize={10} width={100} tickFormatter={(v) => v.split('@')[0]} />
            <Tooltip formatter={(val) => [`${val}件`, '件数']} />
            <Bar dataKey="count" fill="#6366f1" radius={[0, 4, 4, 0]} name="件数" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 12. Domain Miss Rate */}
      <ChartCard title="12. ドメイン別・未回答質問の割合">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.domainData} layout="vertical" margin={{ left: 20 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" fontSize={12} />
            <YAxis dataKey="domain" type="category" fontSize={10} width={80} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar dataKey="resolved" stackId="a" fill={RESOLVED_COLOR} name="解決済" />
            <Bar dataKey="unresolved" stackId="a" fill={UNRESOLVED_COLOR} name="未回答" radius={[0, 4, 4, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 13. Repeat User Distribution */}
      <ChartCard title="13. ユーザーごとのリピート回数分布">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.repeatData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" fontSize={12} />
            <YAxis fontSize={12} />
            <Tooltip formatter={(val) => [`${val}人`, 'ユーザー数']} />
            <Bar dataKey="count" fill="#ec4899" radius={[4, 4, 0, 0]} name="ユーザー数" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 14. Domain vs Time Heatmap (Scatter as proxy) */}
      <ChartCard title="14. ドメイン別・時間帯別ヒートマップ">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ left: 20 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="hour" type="number" name="時間" tickFormatter={(v) => `${v}時`} domain={[0, 23]} fontSize={12} />
            <YAxis dataKey="domain" type="category" name="ドメイン" fontSize={10} width={80} />
            <ZAxis dataKey="count" type="number" range={[50, 400]} name="件数" />
            <Tooltip cursor={{ strokeDasharray: '3 3' }} formatter={(val, name) => [val, name === 'count' ? '件数' : name]} />
            <Scatter name="アクセス" data={data.heatmapFinal} fill="#8884d8" />
          </ScatterChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 15. Top Keywords */}
      <ChartCard title="15. 頻出キーワードランキング">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.topKwsData} layout="vertical" margin={{ left: 20 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" fontSize={12} />
            <YAxis dataKey="kw" type="category" fontSize={10} width={80} />
            <Tooltip formatter={(val) => [`${val}件`, '出現回数']} />
            <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} name="出現回数" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 16. Missed Keywords */}
      <ChartCard title="16. 未回答質問の頻出キーワード">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.missedKwsData} layout="vertical" margin={{ left: 20 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={false} />
            <XAxis type="number" fontSize={12} />
            <YAxis dataKey="kw" type="category" fontSize={10} width={80} />
            <Tooltip formatter={(val) => [`${val}件`, '未回答件数']} />
            <Bar dataKey="count" fill={UNRESOLVED_COLOR} radius={[0, 4, 4, 0]} name="未回答件数" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 17. Category Share */}
      <ChartCard title="17. カテゴリ別割合">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data.categoryData} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="total" nameKey="category" label={({category, percent}) => percent > 0.05 ? category : ''}>
              {data.categoryData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 18. Category Miss Rate */}
      <ChartCard title="18. カテゴリ別未回答率">
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="70%" data={data.categoryData}>
            <PolarGrid />
            <PolarAngleAxis dataKey="category" tick={{ fontSize: 10 }} />
            <PolarRadiusAxis angle={30} domain={[0, 100]} tickFormatter={(v) => `${v}%`} />
            <Radar name="未回答率" dataKey="missRate" stroke={UNRESOLVED_COLOR} fill={UNRESOLVED_COLOR} fillOpacity={0.6} />
            <Tooltip formatter={(val) => [`${val}%`, '未回答率']} />
          </RadarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 19. Question Length Distribution */}
      <ChartCard title="19. 質問の文字数分布">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data.qLengthData}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" fontSize={10} angle={-45} textAnchor="end" height={50} />
            <YAxis fontSize={12} />
            <Tooltip formatter={(val) => [`${val}件`, '件数']} />
            <Bar dataKey="count" fill="#14b8a6" radius={[4, 4, 0, 0]} name="件数" />
          </BarChart>
        </ResponsiveContainer>
      </ChartCard>

      {/* 20. Q&A Length Correlation */}
      <ChartCard title="20. 質問と回答の文字数相関">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="q" type="number" name="質問文字数" unit="字" fontSize={12} />
            <YAxis dataKey="a" type="number" name="回答文字数" unit="字" fontSize={12} />
            <Tooltip cursor={{ strokeDasharray: '3 3' }} />
            <Scatter name="Q&A" data={data.qaScatterData} fill="#8b5cf6" opacity={0.6} />
          </ScatterChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
};
