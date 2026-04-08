import { Button, Result } from "antd";
import { Link } from "react-router-dom";

export const NotFoundPage = () => (
  <div className="not-found">
    <Result
      status="404"
      title="页面不存在"
      subTitle="请检查地址，或返回图片工作台继续操作。"
      extra={
        <Button type="primary">
          <Link to="/images">返回工作台</Link>
        </Button>
      }
    />
  </div>
);
