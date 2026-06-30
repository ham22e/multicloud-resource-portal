import os
import click
from flask.cli import with_appcontext
from werkzeug.security import generate_password_hash
from models import db, User


@click.command('seed-superadmin')
@with_appcontext
def seed_superadmin():
    """슈퍼 관리자 계정을 생성한다. 이미 존재하면 스킵."""
    existing = User.query.filter_by(username='admin').first()
    if existing:
        click.echo("[skip] 'admin' 계정이 이미 존재합니다.")
        return

    raw_pw = os.environ.get('SUPERADMIN_PASSWORD')
    if not raw_pw:
        click.echo("[error] SUPERADMIN_PASSWORD 환경변수가 설정되지 않았습니다.", err=True)
        return

    superadmin = User(
        username='admin',
        name='시스템 관리자',
        email='admin@example.com',
        password_hash=generate_password_hash(raw_pw),
        status='active',
        role='superadmin',
    )
    db.session.add(superadmin)
    db.session.commit()
    click.echo("[ok] 슈퍼 관리자 'admin' 계정이 생성되었습니다.")
