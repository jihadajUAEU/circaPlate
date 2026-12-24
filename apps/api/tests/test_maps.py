import os
import unittest
from unittest.mock import AsyncMock, patch

import httpx
from app import maps


@patch.dict(os.environ, AZURE_MAPS_KEY="test", AZURE_MAPS_ROUTING="")
class Maps(unittest.IsolatedAsyncioTestCase):
    async def test_fail_closed(self):
        with patch.object(maps.httpx, "AsyncClient") as client:
            with patch.object(maps.ledger, "pool", None):
                self.assertEqual((await maps.tile(4, 1, 1)).status_code, 204)
            with patch.object(maps.ledger, "pool", AsyncMock()) as pool:
                pool.fetchval.side_effect = [None, TimeoutError()]
                for _ in range(2):
                    self.assertEqual((await maps.tile(4, 1, 1)).status_code, 204)
                await maps.tile(4, 16, 1)
                p = maps.Point(lat=25, lng=55)
                self.assertIsNone((await maps.drive(p, p))["seconds"])
                self.assertEqual(pool.fetchval.await_count, 2)
            client.assert_not_called()

    async def test_last_slot_and_exhaustion(self):
        with patch.object(maps.ledger, "pool", AsyncMock()) as pool, patch.object(
                httpx.AsyncClient, "request", return_value=httpx.Response(200, content=b"\x89PNG")) as send:
            pool.fetchval.side_effect = [maps.DAILY["tile"], None]
            self.assertEqual((await maps.tile(4, 1, 1)).status_code, 200)
            self.assertEqual((await maps.tile(4, 1, 1)).status_code, 204)
            send.assert_awaited_once()
            self.assertEqual(pool.fetchval.call_args.args[1:], ("tile", 1500))

    @patch.dict(os.environ, AZURE_MAPS_ROUTING="enabled")
    async def test_route(self):
        props = dict(type="RoutePath", distanceInMeters=2433, durationTrafficInSeconds=285)
        result = {"features": [{"features": [{"properties": props}]}]}
        with patch.object(maps, "reserve", return_value=1), patch.object(
                httpx.AsyncClient, "request", return_value=httpx.Response(200, json=result)) as send:
            estimate = await maps.drive(maps.Point(lat=25, lng=55), maps.Point(lat=26, lng=55))
            self.assertEqual(estimate, dict(meters=2433, seconds=285))
            self.assertEqual(send.call_args.kwargs["json"]["features"][0]["geometry"]["coordinates"], [55, 25])
