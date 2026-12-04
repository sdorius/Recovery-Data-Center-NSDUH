"""Convert the projected us-atlas states-albers-10m TopoJSON to SVG paths."""
import argparse
import json
from pathlib import Path


def build(topology):
    scale = topology["transform"]["scale"]
    origin = topology["transform"]["translate"]
    arcs = []
    for arc in topology["arcs"]:
        x = y = 0
        points = []
        for dx, dy in arc:
            x += dx
            y += dy
            points.append((round(x * scale[0] + origin[0], 1), round(y * scale[1] + origin[1], 1)))
        arcs.append(points)

    def ring_points(indices):
        points = []
        for index in indices:
            arc = arcs[index] if index >= 0 else arcs[~index][::-1]
            points.extend(arc if not points else arc[1:])
        return points

    states = []
    for geometry in topology["objects"]["states"]["geometries"]:
        polygons = [geometry["arcs"]] if geometry["type"] == "Polygon" else geometry["arcs"]
        rings = [ring_points(ring) for polygon in polygons for ring in polygon]
        path = "".join("M" + "L".join(f"{x:g},{y:g}" for x, y in ring) + "Z" for ring in rings)
        fips = int(geometry["id"])
        states.append({"fips": fips, "name": geometry["properties"]["name"], "path": path})
    return sorted(states, key=lambda state: state["name"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("topology", type=Path)
    parser.add_argument("--output", type=Path, default=Path("data/us_states_map.json"))
    args = parser.parse_args()
    features = build(json.loads(args.topology.read_text()))
    args.output.write_text(json.dumps(features, separators=(",", ":")) + "\n", encoding="utf-8")
