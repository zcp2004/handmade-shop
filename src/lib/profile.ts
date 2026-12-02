/** 下单人信息：记住上次填写的收货信息，下次自动填充 */
export interface Profile {
  customer_name: string;
  phone: string;
  wechat: string;
  address: string;
}

const LS_PROFILE = 'handmade_profile_v1';

export function loadProfile(): Partial<Profile> {
  try {
    const raw = localStorage.getItem(LS_PROFILE);
    return raw ? (JSON.parse(raw) as Partial<Profile>) : {};
  } catch {
    return {};
  }
}

export function saveProfile(p: Profile): void {
  try {
    localStorage.setItem(LS_PROFILE, JSON.stringify(p));
  } catch {
    // 存储失败忽略
  }
}

/* 记住上次的搜索/筛选条件 */
export function sessionGet(key: string): string {
  try {
    return sessionStorage.getItem(key) ?? '';
  } catch {
    return '';
  }
}

export function sessionSet(key: string, value: string): void {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // 忽略
  }
}
