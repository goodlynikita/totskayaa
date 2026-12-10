"""Build static CRM and lesson pages without copying data or credentials."""
import argparse
import json
import re
from pathlib import Path
from shutil import copyfile


def build(destination, origin):
    if not re.fullmatch(r'https://[A-Za-z0-9.-]+(?::[0-9]{1,5})?', origin):
        raise ValueError('Specify a public HTTPS origin without a path or query')
    source = Path(__file__).resolve().parent
    config = (source / 'api-config.js').read_text().replace(
        "const crmApiOrigin = '';", f"const crmApiOrigin = {json.dumps(origin)};"
    )
    for directory, page, app in [('crm', 'crm.html', 'crm.js'), ('lesson', 'index.html', 'player.js')]:
        target = destination / directory
        target.mkdir(parents=True, exist_ok=True)
        copyfile(source / page, target / 'index.html')
        copyfile(source / app, target / app)
        copyfile(source / 'style.css', target / 'style.css')
        (target / 'api-config.js').write_text(config)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('destination', type=Path, help='Path of the static output directory')
    parser.add_argument('api_origin')
    args = parser.parse_args()
    build(args.destination, args.api_origin)
