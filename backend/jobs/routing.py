from django.urls import path

from .consumers import DIDAudioBridgeConsumer

websocket_urlpatterns = [
    path("ws/interviews/bridge/<str:session_id>/", DIDAudioBridgeConsumer.as_asgi()),
]
