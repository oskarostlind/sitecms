<script lang="ts">
  import { SitecmsAnalytics } from "sitecms-sveltekit/analytics";
  import { SitecmsPreview } from "sitecms-sveltekit/preview";

  let { data, children } = $props();
</script>

{@render children()}

<SitecmsPreview preview={data.sitecmsPreview} />
<SitecmsAnalytics disabled={!!data.sitecmsPreview} />
