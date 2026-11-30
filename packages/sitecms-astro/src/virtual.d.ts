declare module "virtual:sitecms-astro/config" {
  const config: import("./runtime-config.js").RuntimeConfig;
  export default config;
}
