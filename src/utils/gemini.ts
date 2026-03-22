import { GoogleGenAI } from '@google/genai';
import { LogEntry, extractKeywords } from './dataProcessing';

export async function generateGeminiInsights(logs: LogEntry[]): Promise<string> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('Gemini API Key is not set.');
  }

  const ai = new GoogleGenAI({ apiKey });

  // Calculate summary stats for the prompt
  const total = logs.length;
  const resolved = logs.filter(l => l.isResolved).length;
  const hitRate = total > 0 ? Math.round((resolved / total) * 100) : 0;
  
  const unresolvedLogs = logs.filter(l => !l.isResolved);
  
  // Top missed keywords
  const missedKeywordCounts: Record<string, number> = {};
  unresolvedLogs.forEach(log => {
    const kws = extractKeywords(log.question);
    kws.forEach(kw => {
      missedKeywordCounts[kw] = (missedKeywordCounts[kw] || 0) + 1;
    });
  });
  const topMissedKeywords = Object.entries(missedKeywordCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([kw, count]) => `${kw} (${count}件)`)
    .join(', ');

  // Top categories missed
  const missedCategoryCounts: Record<string, number> = {};
  unresolvedLogs.forEach(log => {
    missedCategoryCounts[log.category] = (missedCategoryCounts[log.category] || 0) + 1;
  });
  const topMissedCategories = Object.entries(missedCategoryCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([cat, count]) => `${cat} (${count}件)`)
    .join(', ');

  // Sample unresolved questions (up to 5)
  const sampleUnresolved = unresolvedLogs
    .slice(0, 5)
    .map(l => `- ${l.question}`)
    .join('\n');

  const prompt = `
あなたは企業のITヘルプデスクを支援する優秀なデータアナリストです。
社内AIチャットボットのアクセスログを集計した以下のデータに基づき、チャットボットの改善に向けた見解と要件定義（改善アクション）を提示してください。

【集計データ】
- 総問い合わせ件数: ${total}件
- 回答ヒット率（解決率）: ${hitRate}%
- 未回答（回答なし）の件数: ${total - resolved}件
- 未回答の質問に多く含まれるキーワード: ${topMissedKeywords || '特になし'}
- 未回答が多いカテゴリ: ${topMissedCategories || '特になし'}

【未回答の質問サンプル】
${sampleUnresolved || '特になし'}

以下の構成で、Markdown形式で出力してください。
1. 現状のサマリー（ログ全体から読み取れる利用傾向の要約）
2. チャットボットの弱点（ナレッジギャップ）分析
3. ユーザーのペインポイント（ユーザーが何に最も困っているかの推測）
4. 改善アクション提案（管理者が次に追加・修正すべきFAQの具体案を3〜5件）
`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.1-pro-preview',
    contents: prompt,
  });

  return response.text || '分析結果を取得できませんでした。';
}
