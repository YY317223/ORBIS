"""Pack Natural Earth 1:10m lakes and rivers into a local overlay. Requires pyshp."""
import struct
import sys
from pathlib import Path

import shapefile


def build(source, output):
    with output.open('wb') as stream:
        for is_lake, name in enumerate(('rivers_lake_centerlines', 'lakes')):
            with shapefile.Reader(str(source / (name + '.zip'))) as shapes:
                for item in shapes.iterShapeRecords(fields=['featurecla', 'scalerank']):
                    kind = item.record.featurecla
                    if kind == 'Lake Centerline':
                        continue
                    style = 2 if 'Intermittent' in kind else is_lake
                    geom = item.shape
                    ends = list(geom.parts) + [len(geom.points)]
                    for start, end in zip(ends, ends[1:]):
                        points = []
                        for lon, lat in geom.points[start:end]:
                            xy = (round((lon + 180) * 180), round((lat + 90) * 180))
                            if not points or points[-1] != xy:
                                points.append(xy)
                        if len(points) < (4 if is_lake else 2):
                            continue
                        stream.write(struct.pack('<BBH', style, item.record.scalerank, len(points)))
                        for x, y in points:
                            stream.write(struct.pack('<HH', x, y))


if __name__ == '__main__':
    build(Path(sys.argv[1]), Path(__file__).resolve().parents[1] / 'dist/assets/water.bin')
