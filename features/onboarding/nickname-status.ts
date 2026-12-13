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

export function nicknameStatus(value: string, keepNickname?: string): NicknameStatus {
  const validation = validateNickname(value);
  const isMine = keepNickname !== undefined && value.normalize('NFC') === keepNickname.normalize('NFC');
  return validation === 'valid' && !isMine && isDemoNicknameTaken(value) ? 'duplicate' : validation;
}
