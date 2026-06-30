from .network_api import ncp_network_api
from .server_api import ncp_server_api
from .storage_api import ncp_storage_api
from .loadbalancer_api import ncp_loadbalancer_api
from .database_api import ncp_database_api
from .container_api import ncp_container_api
from .management_api import ncp_management_api
from .util_routes import ncp_util_bp

def register_ncp_blueprints(app):
    app.register_blueprint(ncp_util_bp, url_prefix="/ncp")
    app.register_blueprint(ncp_network_api, url_prefix="/ncp/api/network")
    app.register_blueprint(ncp_server_api, url_prefix="/ncp/api/server")
    app.register_blueprint(ncp_storage_api, url_prefix="/ncp/api/server")
    app.register_blueprint(ncp_loadbalancer_api, url_prefix="/ncp/api/loadbalancer")
    app.register_blueprint(ncp_database_api, url_prefix="/ncp/api/db")
    app.register_blueprint(ncp_container_api, url_prefix="/ncp/api/container")
    app.register_blueprint(ncp_management_api, url_prefix="/ncp/api/mgmt")
