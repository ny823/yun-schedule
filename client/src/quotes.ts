const QUOTES = [
  '今日事，今日毕。',
  '不积跬步，无以至千里。',
  '完成比完美更重要。',
  '把时间用在刀刃上。',
  '每一步都算数。',
  '先完成，再完美。',
  '自律给你自由。',
  '专注当下，未来自来。',
  '小步快跑，日拱一卒。',
  '计划你的工作，工作你的计划。',
  '忙碌不是目的，完成才是。',
  '把大目标拆成今天的一小步。',
  '拖延是梦想的绊脚石。',
  '每天进步一点点。',
  '行动是焦虑的解药。',
  '时间就像海绵里的水，只要愿挤，总还是有的。',
  '莫等闲，白了少年头，空悲切。',
  '千里之行，始于足下。',
  '好记性不如烂笔头。',
  '为者常成，行者常至。',
];

export function dailyQuote(): string {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now.getTime() - start.getTime()) / 86400000);
  return QUOTES[dayOfYear % QUOTES.length];
}

export function greeting(): string {
  const h = new Date().getHours();
  if (h >= 5 && h < 11) return '早上好';
  if (h >= 11 && h < 13) return '中午好';
  if (h >= 13 && h < 18) return '下午好';
  if (h >= 18 && h < 23) return '晚上好';
  return '夜深了';
}
