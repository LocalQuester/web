// 닉네임 입력 상태와 안내 문구. 온보딩과 디지털 주민증 닉네임 수정이 같은 규칙·문구를 쓴다.
import { isDemoNicknameTaken } from './nickname-demo';
import { validateNickname, type NicknameValidation } from './nickname-validation';

export type NicknameStatus = NicknameValidation | 'duplicate';

export const nicknameMessages: Record<NicknameStatus, string> = {
  empty: '한글, 영문 소문자, 숫자로 2~10자까지 가능해요.',
  'too-short': '× 두 글자 이상 입력해주세요.',
  'too-long': '× 열 글자까지 입력할 수 있어요.',
  'invalid-characters': '× 공백 없이 한글, 영문 소문자, 숫자만 가능해요.',
  'unavailable-word': '× 부적절하거나 사용할 수 없는 단어가 포함되어 있어요.',
  duplicate: '× 이미 사용 중인 닉네임이에요.',
  valid: '✓ 사용 가능한 닉네임이에요.',
};

/** 규칙 검사 + 중복 확인(지금은 예시 목록). keepNickname은 내 현재 닉네임이라 중복으로 치지 않는다 */
export function nicknameStatus(value: string, keepNickname?: string): NicknameStatus {
  const validation = validateNickname(value);
  const isMine = keepNickname !== undefined && value.normalize('NFC') === keepNickname.normalize('NFC');
  return validation === 'valid' && !isMine && isDemoNicknameTaken(value) ? 'duplicate' : validation;
}
