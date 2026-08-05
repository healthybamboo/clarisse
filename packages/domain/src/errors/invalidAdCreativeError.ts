import { InvalidValueError } from "./invalidValueError";

/**
 * 直販バナーの素材として受理できない値を渡されたときに送出するエラー。
 *
 * 生成は基底（{@link InvalidValueError}）の `constructor(message, value)` をそのまま使う。
 */
export class InvalidAdCreativeError extends InvalidValueError {}
