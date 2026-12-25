"""Open Blender for this project, listening on the port in .mcp.json.

    blender --python tools/blender-mcp-start.py

The add-on's own port is a preference shared by every project, so this starts
its server directly and leaves the saved preferences alone.
"""
import importlib
import json
from pathlib import Path

import addon_utils
import bpy

config = json.loads((Path(__file__).resolve().parent.parent / ".mcp.json").read_text("utf-8"))
port = int(config["mcpServers"]["blender"]["env"]["BLENDER_PORT"])

addon_utils.enable("blender_mcp")  # this session only, not saved
addon = importlib.import_module("blender_mcp")


def start():
    if getattr(bpy.types, "blendermcp_server", None) is None:
        server = addon.BlenderMCPServer(host="localhost", port=port)
        bpy.types.blendermcp_server = server
        server.start()
        bpy.context.scene.blendermcp_server_running = server.running
        print(f"blender-mcp-start: listening on {port}: {server.running}")


start()
