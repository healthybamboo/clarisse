// CSS Modules（*.module.css）の型宣言。import で class 名マップ（クラス名文字列）を得る。
declare module "*.module.css" {
  const classes: { readonly [key: string]: string };
  export default classes;
}
