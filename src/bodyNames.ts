// Tên Mặt Trăng và năm hành tinh (nhãn trong cảnh, tiêu đề thẻ thông tin). Tệp riêng để ở ngoài gói khởi động:
// chỉ cảnh 3D và gói skyRuntime dùng.

import { pick } from './i18n/locale';

/** Tên quốc tế (nhãn, tiêu đề) và tên tiếng Việt (dòng phụ). */
const BODY_NAMES: Record<string, [string, string]> = {
  moon: ['Moon', 'Mặt Trăng'],
  mercury: ['Mercury', 'Sao Thủy'],
  venus: ['Venus', 'Sao Kim'],
  mars: ['Mars', 'Sao Hỏa'],
  jupiter: ['Jupiter', 'Sao Mộc'],
  saturn: ['Saturn', 'Sao Thổ'],
};
export const bodyName = (id: string): string => pick(BODY_NAMES[id][1], BODY_NAMES[id][0]);
export const bodyNameVi = (id: string): string => BODY_NAMES[id][1];
