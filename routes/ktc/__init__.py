from .util_routes import ktc_util_bp
from .tier_api import ktc_tier_bp
from .public_ip_api import ktc_pub_ip_bp
from .server_api import ktc_server_bp
from .loadbalancer_api import ktc_lb_bp
from .volume_api import ktc_volume_bp
from .firewall_api import ktc_fw_bp
from .watch_api import ktc_watch_bp

def register_ktc_blueprints(app):
    app.register_blueprint(ktc_util_bp, url_prefix='/ktc')
    app.register_blueprint(ktc_tier_bp, url_prefix='/ktc/api/tier')
    app.register_blueprint(ktc_pub_ip_bp, url_prefix='/ktc/api/ip')
    app.register_blueprint(ktc_server_bp, url_prefix='/ktc/api/server')
    app.register_blueprint(ktc_lb_bp, url_prefix='/ktc/api/loadbalancer')
    app.register_blueprint(ktc_volume_bp, url_prefix='/ktc/api/volume')
    app.register_blueprint(ktc_fw_bp, url_prefix='/ktc/api/firewall')
    app.register_blueprint(ktc_watch_bp, url_prefix='/ktc/api/watch')