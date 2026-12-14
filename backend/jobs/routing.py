from django.urls import path

from .consumers import DIDAudioBridgeConsumer, RetellTranscriptMonitorConsumer

websocket_urlpatterns = [
    path("ws/interviews/bridge/<str:session_id>/", DIDAudioBridgeConsumer.as_asgi()),
    path("ws/interviews/transcript/", RetellTranscriptMonitorConsumer.as_asgi()),
]
