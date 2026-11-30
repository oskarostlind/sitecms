<script lang="ts">
  import { editable } from "sitecms-sveltekit";

  let { data } = $props();
</script>

<p id="statisk" {...editable("statisk", "text")}>{data.text}</p>
