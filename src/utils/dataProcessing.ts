import Papa from 'papaparse';
import { parse, format, isValid, startOfDay, endOfDay } from 'date-fns';

export interface LogEntry {
  id: string;
  timestamp: Date;
  dateStr: string;
  email: string;
  domain: string;
  question: string;
  answer: string;
  isResolved: boolean;
  hour: number;
  dayOfWeek: number;
  qLength: number;
  aLength: number;
  category: string;
}

const IT_KEYWORDS = ['RAID', 'BIOS', 'OS', 'Windows', 'Linux', 'HDD', 'SSD', 'メモリ', 'エラー', 'パスワード', 'ネットワーク', 'ライセンス', 'バックアップ', 'アップデート', 'CPU', 'GPU', 'VLAN', 'サーバー', 'クラウド', '仮想化', 'VMware', 'vSphere', 'ESXi', 'ストレージ', '電源'];

const CATEGORY_RULES = [
  { name: 'ハードウェア', keywords: ['RAID', 'BIOS', 'HDD', 'SSD', 'メモリ', 'CPU', 'GPU', '電源', 'サーバー', '物理'] },
  { name: 'OS/ソフトウェア', keywords: ['OS', 'Windows', 'Linux', 'Ubuntu', 'ソフトウェア', 'ライセンス', 'アップデート', 'パッチ'] },
  { name: 'ネットワーク', keywords: ['ネットワーク', 'VLAN', 'IP', 'MAC', 'ポート', 'LAN', 'Wi-Fi'] },
  { name: '仮想化/クラウド', keywords: ['仮想化', 'VMware', 'vSphere', 'ESXi', 'クラウド', 'AWS', 'Azure'] },
  { name: '運用/保守', keywords: ['バックアップ', 'エラー', 'パスワード', 'ログ', '監視', '保守'] },
];

function categorize(question: string): string {
  const upperQ = question.toUpperCase();
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some(kw => upperQ.includes(kw.toUpperCase()))) {
      return rule.name;
    }
  }
  return 'その他';
}

export function parseCSV(file: File): Promise<LogEntry[]> {
  return new Promise((resolve, reject) => {
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        try {
          const data = results.data as any[];
          const logs: LogEntry[] = data.map((row, index) => {
            // Find columns dynamically based on common Japanese headers or fallback to index if possible
            const keys = Object.keys(row);
            const dateKey = keys.find(k => k.includes('日時') || k.includes('Date')) || keys[0];
            const emailKey = keys.find(k => k.includes('E-Mail') || k.includes('Email') || k.includes('メール')) || keys[1];
            const questionKey = keys.find(k => k.includes('質問') || k.includes('内容') || k.includes('Question')) || keys[2];
            const answerKey = keys.find(k => k.includes('回答') || k.includes('Answer')) || keys[3];
            const unresolvedKey = keys.find(k => k.includes('未解決')) || keys[4];

            const rawDate = row[dateKey];
            let parsedDate = new Date(rawDate);
            if (!isValid(parsedDate)) {
              // Try parsing specific format like yyyy/M/d H:mm
              parsedDate = new Date(rawDate.replace(/-/g, '/'));
            }
            if (!isValid(parsedDate)) {
               parsedDate = new Date(); // Fallback
            }

            const email = row[emailKey] || '';
            const domain = email.includes('@') ? email.split('@')[1] : 'unknown';
            const question = row[questionKey] || '';
            const answer = row[answerKey] || '';
            
            let isResolved = answer.trim() !== '回答なし' && answer.trim() !== '';
            if (unresolvedKey && row[unresolvedKey] !== undefined && row[unresolvedKey] !== '') {
              const unres = String(row[unresolvedKey]).trim();
              if (unres === '1' || unres.toUpperCase() === 'TRUE' || unres === '〇' || unres === 'はい' || unres === '未解決') {
                isResolved = false;
              } else if (unres === '0' || unres.toUpperCase() === 'FALSE' || unres === '×' || unres === 'いいえ' || unres === '解決済') {
                isResolved = true;
              }
            }

            return {
              id: `log-${index}`,
              timestamp: parsedDate,
              dateStr: format(parsedDate, 'yyyy-MM-dd'),
              email,
              domain,
              question,
              answer,
              isResolved,
              hour: parsedDate.getHours(),
              dayOfWeek: parsedDate.getDay(),
              qLength: question.length,
              aLength: answer.length,
              category: categorize(question),
            };
          }).filter(log => log.question); // Filter out empty rows
          
          // Sort by timestamp ascending
          logs.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());
          resolve(logs);
        } catch (err) {
          reject(err);
        }
      },
      error: (error) => {
        reject(error);
      }
    });
  });
}

export function extractKeywords(text: string): string[] {
  const upperText = text.toUpperCase();
  return IT_KEYWORDS.filter(kw => upperText.includes(kw.toUpperCase()));
}

export function downloadCSV(data: LogEntry[], filename: string) {
  const csvData = data.map(log => ({
    '日時': format(log.timestamp, 'yyyy/MM/dd HH:mm:ss'),
    'E-Mailアドレス': log.email,
    '質問内容': log.question,
    '回答': log.answer,
    '未解決': log.isResolved ? 'FALSE' : 'TRUE',
  }));
  
  const csv = Papa.unparse(csvData);
  const blob = new Blob([new Uint8Array([0xEF, 0xBB, 0xBF]), csv], { type: 'text/csv;charset=utf-8;' }); // Add BOM for Excel
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  link.style.visibility = 'hidden';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
