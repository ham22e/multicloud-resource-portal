from .ktc import register_ktc_blueprints
from .ncp import register_ncp_blueprints

def register_blueprints(app):
    register_ktc_blueprints(app)
    register_ncp_blueprints(app)
