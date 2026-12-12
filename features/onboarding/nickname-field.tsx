'use client';

import type { InputHTMLAttributes } from 'react';
import { limitNickname, nicknameCharacters, NICKNAME_MAX_LENGTH } from './nickname-validation';
import { nicknameMessages, type NicknameStatus } from './nickname-status';
import styles from './nickname.module.css';

/** 닉네임 입력칸 + 글자 수 + 안내 문구. 한글 조합 중에는 오류를 보여 주지 않는다 */
export function NicknameField({ id, value, status, isComposing, onValueChange, onComposingChange, ...inputProps }: {
  id: string;
  value: string;
  status: NicknameStatus;
  isComposing: boolean;
  onValueChange: (value: string) => void;
  onComposingChange: (isComposing: boolean) => void;
} & Pick<InputHTMLAttributes<HTMLInputElement>, 'autoFocus' | 'placeholder'>) {
  const isError = status !== 'empty' && status !== 'valid' && !isComposing;
  const isValid = status === 'valid' && !isComposing;

  function completeInput(input: HTMLInputElement) {
    const limited = limitNickname(input.value);
    // 같은 값으로 상태가 유지되어도 실제 입력창의 초과 문자를 즉시 제거합니다.
    if (input.value !== limited) input.value = limited;
    onValueChange(limited);
  }

  return <>
    <div className={styles.field}>
      <input
        id={id}
        className={styles.input}
        type="text"
        name="nickname"
        aria-label="닉네임"
        placeholder="닉네임 입력"
        {...inputProps}
        value={value}
        aria-describedby={`${id}-message ${id}-count`}
        aria-invalid={isError}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        onChange={event => {
          completeInput(event.currentTarget);
        }}
        onCompositionStart={() => {
          onComposingChange(true);
        }}
        onCompositionEnd={event => {
          onComposingChange(false);
          completeInput(event.currentTarget);
        }}
      />
      <span id={`${id}-count`} className={styles.count}>{nicknameCharacters(value).length}/{NICKNAME_MAX_LENGTH}</span>
    </div>
    <p id={`${id}-message`} className={`${styles.message} ${isError ? styles.error : isValid ? styles.success : ''}`} aria-live="polite">
      {isComposing ? nicknameMessages.empty : nicknameMessages[status]}
    </p>
  </>;
}
