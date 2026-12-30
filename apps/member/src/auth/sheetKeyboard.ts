import { createContext, useContext } from 'react';

/** True while the keyboard is open over the sign in sheet (shared with the forms inside it). */
export const SheetKeyboardContext = createContext(false);

export function useSheetKeyboardOpen(): boolean {
  return useContext(SheetKeyboardContext);
}
