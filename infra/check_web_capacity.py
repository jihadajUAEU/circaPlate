"""Read-only Azure Monitor check. Supply a UTC start time before the browser suites."""
import argparse
import datetime as dt
import json
import subprocess


def az(*args):
    return json.loads(subprocess.check_output(["az", *args, "--only-show-errors", "-o", "json"]))


def check(group, start, end):
    app = az("containerapp", "show", "-n", "ca-circaplate-web", "-g", group,
             "--query", "{id:id,scale:properties.template.scale,revision:properties.latestReadyRevisionName}")
    base = ["monitor", "metrics", "list", "--resource", app["id"], "--interval", "PT1M",
            "--start-time", start, "--end-time", end]
    data = az(*base, "--metric", "Replicas", "Requests", "UsageNanoCores", "WorkingSetBytes")
    by_status = az(*base, "--metric", "Requests", "--filter", "statusCodeCategory eq '*'")
    rows = {}
    for metric in data["value"]:
        name = metric["name"]["value"]
        field = {"Requests": "total", "Replicas": "maximum"}.get(name, "average")
        for series in metric["timeseries"]:
            for entry in series["data"]:
                if entry.get(field) is not None:
                    rows.setdefault(entry["timeStamp"], {})[name] = entry[field]
    counts = {}
    for series in by_status["value"][0]["timeseries"]:
        for dim in series["metadatavalues"]:
            if dim["name"]["value"].casefold() == "statuscodecategory":
                counts[dim["value"]] = sum(e.get("total") or 0 for e in series["data"])
    scale = app["scale"]
    print(json.dumps(dict(revision=app["revision"], minimum=scale["minReplicas"],
                          maximum=scale["maxReplicas"], requests=counts, minutes=rows), indent=2))
    if not any(counts.values()) or not any(r.get("Replicas") for r in rows.values()):
        raise SystemExit("Incomplete metrics. Allow time for Azure Monitor ingestion.")
    if any(k.startswith("5") and v for k, v in counts.items()):
        raise SystemExit("Server errors recorded during the observation window.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--group", default="rg-circaplate-prod")
    parser.add_argument("--start", required=True)
    parser.add_argument("--end", default=dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))
    args = parser.parse_args()
    check(args.group, args.start, args.end)
