export type ActionState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
  // The saved id of each item, in the order they were sent.
  ids?: string[];
};

export const initialActionState: ActionState = {};
